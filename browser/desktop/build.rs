fn main() {
    println!("cargo:rerun-if-changed=../shelf");
    #[cfg(windows)]
    winresource::WindowsResource::new()
        .set_icon("../../favicon.ico")
        .set("ProductName", "Arcade Shelf")
        .set("FileDescription", "Arcade Shelf")
        .set("LegalCopyright", "© 2026 The Arcade Shelf")
        .compile()
        .expect("the icon of the app");
}
