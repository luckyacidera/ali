fn main() {
    println!("cargo:rerun-if-env-changed=ALI_INSTALL_TRACKING_URL");
    tauri_build::build()
}
