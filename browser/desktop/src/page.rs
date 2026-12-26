//! Pages from other sites. Every connection of theirs leads through the gate (gate.rs), and here is what each web engine needs for that.
//! And so that a page that must not open leaves the one before it as it is, on whatever way it was called.
//!
//! "prepare" comes before the web view is made. "check" comes after it, before its first page. If that does not work, no page opens.

use crate::{Say, gate::Gate, host, web_address};
use std::sync::Arc;
use tao::event_loop::EventLoopProxy;
use wry::{WebView, WebViewBuilder};

pub use system::{check, possible, prepare};

/// A page that is open, or will be in a moment.
#[derive(Clone)]
pub struct Visit {
    pub number: u32,
    pub door: u16, // of the gate
    pub gate: Arc<Gate>,
    pub out: EventLoopProxy<Say>,
    #[cfg_attr(target_os = "linux", allow(dead_code))] // there it is another folder (main.rs)
    pub apart: bool, // it keeps what it saves in another place than the pages of the kids
}

impl Visit {
    fn say(&self, what: Say) {
        let _ = self.out.send_event(what);
    }

    /// May this whole page come? If nobody has asked about its site yet, it may: then the gate looks at it on the way.
    fn may(&self, url: &str) -> bool {
        if !web_address(url) {
            return url.starts_with("about:") || url.starts_with("blob:");
        }
        let why = self.gate.begin(&host(url)).unwrap_or_default();
        let fine = why.is_empty();
        if !fine {
            self.say(Say::Blocked(self.number, url.into(), why));
        }
        fine
    }

    /// WebKit: a part of the page is on its way. If the gate will not let it through, nothing of ours can be in it, so the play layer of the page itself has to say why.
    #[cfg(not(windows))]
    fn part(&self, url: &str) {
        let why = self.gate.begin(&host(url)).unwrap_or_default();
        if web_address(url) && !why.is_empty() {
            self.say(Say::Part(self.number, url.into(), why));
        }
    }
}

/// WebKit asks for the parts of a page as well, and only at the answer of the site it says which of the two it is. Of a dangerous site
/// not even that is fetched, because the gate refuses the connection.
#[cfg(target_os = "linux")]
mod system {
    use super::*;
    use gtk::glib::object::Cast;
    use std::{cell::Cell, rc::Rc};
    use webkit2gtk::{
        LoadEvent, NavigationPolicyDecision, NavigationPolicyDecisionExt, NetworkError, PolicyDecisionExt, PolicyError, ResponsePolicyDecision, ResponsePolicyDecisionExt, URIRequestExt,
        URIResponseExt, WebViewExt,
    };
    use wry::{ProxyConfig, ProxyEndpoint, WebViewExtUnix};

    pub fn possible() -> bool {
        true
    }

    pub fn prepare<'a>(b: WebViewBuilder<'a>, visit: &Visit) -> WebViewBuilder<'a> {
        b.with_proxy_config(ProxyConfig::Http(ProxyEndpoint { host: "127.0.0.1".into(), port: visit.door.to_string() }))
    }

    pub fn check(web: &WebView, visit: &Visit) -> std::result::Result<(), String> {
        let v = visit.clone();
        web.webview().connect_decide_policy(move |_, decision, _| {
            let fine = if let Some(d) = decision.downcast_ref::<ResponsePolicyDecision>() {
                let url = d.response().and_then(|r| r.uri()).unwrap_or_default();
                !d.is_main_frame_main_resource() || v.may(&url)
            } else if let Some(d) = decision.downcast_ref::<NavigationPolicyDecision>() {
                let url = d.navigation_action().and_then(|a| a.request()).and_then(|r| r.uri()).unwrap_or_default();
                v.part(&url); // or a whole page, and then nobody finds a part with that address
                web_address(&url) || url.starts_with("about:") || url.starts_with("blob:") || url.is_empty()
            } else {
                true
            };
            if !fine {
                decision.ignore();
            }
            !fine
        });
        let failed = Rc::new(Cell::new(false));
        let (it, v) = (failed.clone(), visit.clone());
        web.webview().connect_load_failed(move |_, _, url, error| {
            it.set(true);
            if !web_address(url) || error.matches(NetworkError::Cancelled) || error.matches(PolicyError::FrameLoadInterruptedByPolicyChange) {
                return false;
            }
            v.say(Say::Failed(v.number, url.into()));
            true // no page of WebKit about it: the one before it stays
        });
        let v = visit.clone();
        web.webview().connect_load_changed(move |web, now| match now {
            LoadEvent::Started => failed.set(false),
            LoadEvent::Committed => v.gate.next(),
            LoadEvent::Finished if !failed.get() => v.say(Say::Went(v.number, web.uri().unwrap_or_default().into())),
            _ => {}
        });
        Ok(())
    }
}

/// Here every page and every part of a page can be looked at before it is fetched, while the engine waits for the answer.
#[cfg(windows)]
mod system {
    use super::*;
    use std::{
        cell::RefCell,
        collections::HashMap,
        rc::Rc,
        thread,
    };
    use webview2_com::{LaunchingExternalUriSchemeEventHandler, Microsoft::Web::WebView2::Win32::*, NavigationCompletedEventHandler, NavigationStartingEventHandler, WebResourceRequestedEventHandler, take_pwstr};
    use windows::{
        Win32::UI::Shell::SHCreateMemStream,
        core::{BOOL, Interface, PWSTR, Result, w},
    };
    use wry::{WebViewBuilderExtWindows, WebViewExtWindows};

    pub fn possible() -> bool {
        true
    }

    /// The same as for the games (builder in main.rs), but with the gate and with Microsoft's own warnings. Even this computer itself is
    /// reached only through the gate, and nothing goes around it.
    pub fn prepare<'a>(b: WebViewBuilder<'a>, visit: &Visit) -> WebViewBuilder<'a> {
        b.with_profile_name(if visit.apart { "parents" } else { "web" }).with_additional_browser_args(format!(
            "--disable-features=msWebOOUI,msPdfOOUI --autoplay-policy=no-user-gesture-required --force_high_performance_gpu \
             --proxy-server=http://127.0.0.1:{} --proxy-bypass-list=<-loopback> --force-webrtc-ip-handling-policy=disable_non_proxied_udp",
            visit.door
        ))
    }

    fn text(get: impl FnOnce(*mut PWSTR) -> Result<()>) -> Result<String> {
        let mut t = PWSTR::null();
        get(&mut t)?;
        Ok(take_pwstr(t))
    }

    /// A page or a part of one that the engine is waiting for.
    struct Job {
        args: ICoreWebView2WebResourceRequestedEventArgs,
        environment: ICoreWebView2Environment,
        whole: bool,
        url: String,
        visit: Visit,
        wait: Option<ICoreWebView2Deferral>,
    }

    impl Job {
        /// "No content" for a whole page leaves the one before it as it is. An empty page takes the place of a part, and the play layer
        /// in it says why (play.js). The layer alone is not enough: it does not run in a part whose scripts the page has switched off.
        fn end(self, why: &str) -> Result<()> {
            unsafe {
                if !why.is_empty() && self.whole {
                    self.args.SetResponse(&self.environment.CreateWebResourceResponse(None, 204, w!("No Content"), w!(""))?)?;
                    self.visit.say(Say::Blocked(self.visit.number, self.url, why.into()));
                } else if !why.is_empty() {
                    self.visit.gate.count(&host(&self.url), why);
                    let page = SHCreateMemStream(Some(format!("<!DOCTYPE html><html data-shelf=\"{why}\">").as_bytes()));
                    self.args.SetResponse(&self.environment.CreateWebResourceResponse(page.as_ref(), 200, w!("OK"), w!("Content-Type: text/html"))?)?;
                }
                self.wait.map_or(Ok(()), |w| w.Complete())
            }
        }
    }

    thread_local! {
        static JOBS: RefCell<(u64, HashMap<u64, Job>)> = Default::default();
    }

    /// The gate has found out about a site that nobody knew.
    pub fn found(job: u64, why: &str) {
        if let Some(job) = JOBS.with_borrow_mut(|j| j.1.remove(&job)) {
            let _ = job.end(why);
        }
    }

    pub fn check(web: &WebView, visit: &Visit) -> std::result::Result<(), String> {
        listen(web, visit).map_err(|e| e.to_string())
    }

    fn listen(web: &WebView, visit: &Visit) -> Result<()> {
        let (view, environment) = (web.webview(), web.environment());
        let mut token = Default::default();
        let page = Rc::new(RefCell::new(String::new())); // the whole page that is on its way

        let (here, v) = (page.clone(), visit.clone());
        let starts = NavigationStartingEventHandler::create(Box::new(move |_, args| {
            let Some(args) = args else { return Ok(()) };
            unsafe {
                let url = text(|t| args.Uri(t))?;
                let mut led = BOOL(0);
                args.IsRedirected(&mut led)?;
                v.gate.next();
                *here.borrow_mut() = url.split('#').next().unwrap_or("").into();
                let mut fine = v.may(&url);
                if fine && led.as_bool() && web_address(&url) && v.gate.page(&host(&url)).is_none() {
                    // Another page leads here, and then the engine asks nobody any more (below). So it stops, and begins anew if all is well.
                    fine = false;
                    let v = v.clone();
                    thread::spawn(move || {
                        let why = v.gate.decide(&host(&url));
                        v.say(if why.is_empty() { Say::Go(v.number, url) } else { Say::Blocked(v.number, url, why) });
                    });
                }
                args.SetCancel(!fine)
            }
        }));

        let (here, v) = (page.clone(), visit.clone());
        let asks = WebResourceRequestedEventHandler::create(Box::new(move |_, args| {
            let Some(args) = args else { return Ok(()) };
            unsafe {
                let url = text(|t| args.Request()?.Uri(t))?;
                if !web_address(&url) {
                    return Ok(());
                }
                let site = host(&url);
                let mut job = Job { args, environment: environment.clone(), whole: *here.borrow() == url, url, visit: v.clone(), wait: None };
                if let Some(why) = v.gate.page(&site) {
                    return job.end(&why);
                }
                job.wait = Some(job.args.GetDeferral()?);
                let id = JOBS.with_borrow_mut(|j| {
                    j.0 += 1;
                    j.1.insert(j.0, job);
                    j.0
                });
                let v = v.clone();
                thread::spawn(move || v.say(Say::Found(id, v.gate.decide(&site))));
            }
            Ok(())
        }));

        let v = visit.clone();
        let ends = NavigationCompletedEventHandler::create(Box::new(move |view, args| {
            let (Some(view), Some(args)) = (view, args) else { return Ok(()) };
            unsafe {
                let (mut good, mut why, mut code) = (BOOL(0), COREWEBVIEW2_WEB_ERROR_STATUS_UNKNOWN, 0);
                args.IsSuccess(&mut good)?;
                args.WebErrorStatus(&mut why)?;
                if let Ok(args) = args.cast::<ICoreWebView2NavigationCompletedEventArgs2>() {
                    args.HttpStatusCode(&mut code)?;
                }
                crate::log(&format!("page {} {} {code} {}", good.as_bool(), why.0, page.borrow()));
                // A site can answer with an error, and that is a page like any other. "No content" and a page that somebody has stopped are none.
                if good.as_bool() || code >= 400 {
                    v.say(Say::Went(v.number, text(|t| view.Source(t))?));
                } else if code == 0 && why != COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED && why != COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED {
                    v.say(Say::Failed(v.number, page.borrow().clone()));
                }
            }
            Ok(())
        }));

        unsafe {
            // An older engine does not ask for parts that run in a process of their own.
            match view.cast::<ICoreWebView2_22>() {
                Ok(view) => view.AddWebResourceRequestedFilterWithRequestSourceKinds(w!("*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT, COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL)?,
                Err(_) => view.AddWebResourceRequestedFilter(w!("*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT)?,
            }
            // A page as a whole gets no further than "starts". But a part of one could ask to start another program.
            if let Ok(view) = view.cast::<ICoreWebView2_18>() {
                let no = LaunchingExternalUriSchemeEventHandler::create(Box::new(|_, args| {
                    let Some(args) = args else { return Ok(()) };
                    crate::log(&format!("no program for {}", text(|t| args.Uri(t))?));
                    args.SetCancel(true)
                }));
                view.add_LaunchingExternalUriScheme(&no, &mut token)?;
            }
            view.add_WebResourceRequested(&asks, &mut token)?;
            view.add_NavigationStarting(&starts, &mut token)?;
            view.add_NavigationCompleted(&ends, &mut token)
        }
    }
}

/// Only from macOS 14 on can the connections of a web view be led somewhere. Before that there is only the list of the parents, and
/// the shelf knows it ("gate" in its state). Everything new is looked up by its name, so that the app starts on older ones as well.
#[cfg(target_os = "macos")]
mod system {
    use super::*;
    use objc2::{
        class,
        ffi::{class_addMethod, class_replaceMethod, object_getClass, objc_release},
        msg_send,
        runtime::{AnyObject, Imp, Sel},
        sel,
    };
    use std::{
        ffi::{CStr, CString, c_char, c_int, c_void},
        mem::transmute,
        sync::{Mutex, OnceLock},
    };
    use wry::{PageLoadEvent, WebViewBuilderExtDarwin, WebViewExtMacOS};

    unsafe extern "C" {
        fn dlopen(path: *const c_char, how: c_int) -> *mut c_void;
        fn dlsym(library: *mut c_void, name: *const c_char) -> *mut c_void;
    }

    /// Something from the part of macOS that knows networks.
    fn network(name: &CStr) -> Option<*mut c_void> {
        unsafe { Some(dlsym(dlopen(c"/System/Library/Frameworks/Network.framework/Network".as_ptr(), 1), name.as_ptr())).filter(|f| !f.is_null()) }
    }

    pub fn possible() -> bool {
        network(c"nw_proxy_config_create_http_connect").is_some() && unsafe { msg_send![class!(WKWebsiteDataStore), instancesRespondToSelector: sel!(setProxyConfigurations:)] }
    }

    /// Pages from other sites keep what they save in a place of their own, and only that one leads through the gate. An address without
    /// https is called again with it: a Mac would not even tell the gate which of the two it is.
    pub fn prepare<'a>(b: WebViewBuilder<'a>, visit: &Visit) -> WebViewBuilder<'a> {
        let v = visit.clone();
        let b = b.with_data_store_identifier(if visit.apart { *b"arcade-shelf-own" } else { *b"arcade-shelf-web" }).with_navigation_handler(move |url| {
            let fine = v.may(&url);
            match v.gate.secure(&url, &host(&url)).filter(|_| fine) {
                Some(url) => v.say(Say::Go(v.number, url)),
                None => return fine,
            }
            false
        });
        let v = visit.clone();
        b.with_on_page_load_handler(move |now, url| match now {
            PageLoadEvent::Started => v.gate.next(),
            PageLoadEvent::Finished => v.say(Say::Went(v.number, url)),
        })
    }

    /// The web view that is open now, for the answers of WebKit that wry does not know.
    static OPEN: Mutex<Option<(usize, Visit)>> = Mutex::new(None);

    pub fn check(web: &WebView, visit: &Visit) -> std::result::Result<(), String> {
        let view = web.webview();
        *OPEN.lock().unwrap() = Some((&*view as *const _ as usize, visit.clone()));
        if possible() { unsafe { lead(msg_send![&*view, configuration], visit.door) }.ok_or("no way through the gate".into()) } else { Ok(()) }
    }

    unsafe fn lead(configuration: *mut AnyObject, door: u16) -> Option<()> {
        unsafe {
            let host = transmute::<*mut c_void, unsafe extern "C" fn(*const c_char, *const c_char) -> *mut AnyObject>(network(c"nw_endpoint_create_host")?);
            let connect = transmute::<*mut c_void, unsafe extern "C" fn(*mut AnyObject, *mut c_void) -> *mut AnyObject>(network(c"nw_proxy_config_create_http_connect")?);
            let port = CString::new(door.to_string()).ok()?;
            let place = host(c"127.0.0.1".as_ptr(), port.as_ptr());
            let proxy = connect(place, std::ptr::null_mut());
            if proxy.is_null() {
                return None;
            }
            // Without the gate nothing may go out.
            transmute::<*mut c_void, unsafe extern "C" fn(*mut AnyObject, bool)>(network(c"nw_proxy_config_set_failover_allowed")?)(proxy, false);
            let all: *mut AnyObject = msg_send![class!(NSArray), arrayWithObject: proxy];
            let store: *mut AnyObject = msg_send![configuration, websiteDataStore];
            let _: () = msg_send![store, setProxyConfigurations: all];
            objc_release(proxy.cast());
            objc_release(place.cast());
        }
        Some(())
    }

    unsafe fn text(from: *mut AnyObject) -> String {
        let t: *const c_char = if from.is_null() { std::ptr::null() } else { unsafe { msg_send![from, UTF8String] } };
        if t.is_null() { String::new() } else { unsafe { CStr::from_ptr(t) }.to_string_lossy().into_owned() }
    }

    type Decide = unsafe extern "C-unwind" fn(*mut AnyObject, Sel, *mut AnyObject, *mut AnyObject, &block2::Block<dyn Fn(isize)>);
    static WRY: OnceLock<Decide> = OnceLock::new();

    /// WebKit asks for the parts of a page as well, and wry does not say which of the two it is. Parts are up to the play layer in them
    /// (play.js) and to the gate, so they are let through before wry is asked.
    unsafe extern "C-unwind" fn decide(me: *mut AnyObject, name: Sel, web: *mut AnyObject, action: *mut AnyObject, answer: &block2::Block<dyn Fn(isize)>) {
        unsafe {
            let target: *mut AnyObject = msg_send![action, targetFrame];
            let whole: bool = target.is_null() || msg_send![target, isMainFrame];
            match WRY.get() {
                Some(wry) if whole => return wry(me, name, web, action, answer),
                _ => answer.call((1,)), // allow
            }
            if let Some((view, visit)) = &*OPEN.lock().unwrap()
                && *view == web as usize
            {
                let request: *mut AnyObject = msg_send![action, request];
                let url: *mut AnyObject = msg_send![request, URL];
                if !url.is_null() {
                    visit.part(&text(msg_send![url, absoluteString]));
                }
            }
        }
    }

    /// A page did not come, and the one before it stays. wry does not listen to that.
    unsafe extern "C-unwind" fn failed(_: *mut AnyObject, _: Sel, web: *mut AnyObject, _: *mut AnyObject, error: *mut AnyObject) {
        unsafe {
            let code: isize = msg_send![error, code];
            let more: *mut AnyObject = msg_send![error, userInfo];
            let key: *mut AnyObject = msg_send![class!(NSString), stringWithUTF8String: c"NSErrorFailingURLStringKey".as_ptr()];
            let url = text(msg_send![more, objectForKey: key]);
            crate::log(&format!("page failed {code} {url}"));
            // Stopped by somebody (-999), or by the answer to "decide" (102).
            if let Some((view, visit)) = &*OPEN.lock().unwrap()
                && *view == web as usize
                && ![-999, 102].contains(&code)
            {
                visit.say(Say::Failed(visit.number, url));
            }
        }
    }

    /// Both have to be there before the web view of a page exists, so the library's stands for all: they share the class that gets the calls.
    pub fn listen(web: &WebView) {
        unsafe {
            let asked: *mut AnyObject = msg_send![&*web.webview(), navigationDelegate];
            if asked.is_null() || WRY.get().is_some() {
                return;
            }
            let class = object_getClass(asked) as *mut _;
            let name = sel!(webView:decidePolicyForNavigationAction:decisionHandler:);
            if let Some(old) = class_replaceMethod(class, name, transmute::<Decide, Imp>(decide), c"v@:@@@?".as_ptr()) {
                let _ = WRY.set(transmute::<Imp, Decide>(old));
            }
            type Failed = unsafe extern "C-unwind" fn(*mut AnyObject, Sel, *mut AnyObject, *mut AnyObject, *mut AnyObject);
            class_addMethod(class, sel!(webView:didFailProvisionalNavigation:withError:), transmute::<Failed, Imp>(failed), c"v@:@@@".as_ptr());
        }
    }
}

#[cfg(windows)]
pub use system::found;
#[cfg(target_os = "macos")]
pub use system::listen;
