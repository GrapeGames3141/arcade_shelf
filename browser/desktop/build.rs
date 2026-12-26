/// The name of the app stands in one place, for all systems.
fn main() {
    println!("cargo:rerun-if-changed=../shelf");
    println!("cargo:rerun-if-changed=../icon");
    let about = std::fs::read_to_string("../shelf/app.json").expect("browser/shelf/app.json");
    let name = about.split("\"name\":\"").nth(1).and_then(|rest| rest.split('"').next()).expect("the name of the app");
    println!("cargo:rustc-env=APP_NAME={name}");
    #[cfg(windows)]
    winresource::WindowsResource::new()
        .set_icon("../icon/windows.ico")
        .set("ProductName", name)
        .set("FileDescription", name)
        .set("LegalCopyright", "© 2026 The Arcade Shelf")
        .compile()
        .expect("the icon of the app");
}
