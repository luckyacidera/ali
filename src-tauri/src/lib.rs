mod installation;
mod pomodoro;
mod spotify;
use std::sync::Mutex;
use tauri::{Emitter, Manager, LogicalSize, PhysicalPosition, WebviewUrl, WebviewWindowBuilder};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;

#[derive(Default)]
struct WidgetState(Mutex<serde_json::Value>);

fn widget_allowed(app: &tauri::AppHandle) -> bool {
    app.state::<WidgetState>().0.lock().map(|data| data.get("enabled").and_then(|value| value.as_bool()).unwrap_or(true)).unwrap_or(false)
}
fn pointer_monitor(app:&tauri::AppHandle)->Option<tauri::Monitor> {
    #[cfg(windows)] unsafe {
        use windows_sys::Win32::{Foundation::POINT,UI::WindowsAndMessaging::GetCursorPos};
        let mut cursor=POINT{x:0,y:0};
        if GetCursorPos(&mut cursor)!=0 {return app.available_monitors().ok()?.into_iter().find(|m| {let p=m.position();let z=m.size();cursor.x>=p.x&&cursor.x<p.x+z.width as i32&&cursor.y>=p.y&&cursor.y<p.y+z.height as i32});}
    }
    None
}
fn place_widget(app: &tauri::AppHandle, expanded: bool, note_open: bool) -> Result<(), String> {
    let widget = app.get_webview_window("widget").ok_or("Widget unavailable")?;
    let monitor = pointer_monitor(app).or_else(|| widget.current_monitor().ok().flatten()).or_else(|| widget.primary_monitor().ok().flatten());
    let (width, height) = (792.0, if expanded { 318.0 } else { 34.0 });
    let _ = note_open;
    widget.set_size(LogicalSize::new(width, height)).map_err(|error| error.to_string())?;
    if let Some(monitor) = monitor {
        let preferred = monitor.position().x + ((monitor.size().width as f64 - 488.0 * monitor.scale_factor()) / 2.0) as i32;
        let x = preferred.min(monitor.position().x + monitor.size().width as i32 - (width * monitor.scale_factor()) as i32).max(monitor.position().x);
        widget.set_position(PhysicalPosition::new(x, monitor.position().y)).map_err(|error| error.to_string())?;
    }
    Ok(())
}
fn show_widget(app: &tauri::AppHandle) -> Result<(), String> {
    if !desktop_active() { return Ok(()); }
    if !widget_allowed(app) { return Ok(()); }
    if let Some(widget) = app.get_webview_window("widget") {
        if widget.is_visible().unwrap_or(false) { return Ok(()); }
        let _ = widget.emit("ali-widget-collapse", ());
    }
    place_widget(app, false, false)?;
    app.get_webview_window("widget").ok_or("Widget unavailable")?.show().map_err(|error| error.to_string())
}
fn open_main(app: &tauri::AppHandle, view: Option<String>, id: Option<String>) -> Result<(), String> {
    if let Some(widget) = app.get_webview_window("widget") { let _ = widget.hide(); }
    let main = app.get_webview_window("main").ok_or("ALI window unavailable")?;
    main.show().map_err(|error| error.to_string())?;
    main.unminimize().map_err(|error| error.to_string())?;
    main.set_focus().map_err(|error| error.to_string())?;
    main.emit("ali-widget-open", serde_json::json!({"view":view.unwrap_or_else(||"dashboard".into()),"id":id})).map_err(|error| error.to_string())
}
#[tauri::command]
fn update_widget_data(app: tauri::AppHandle, state: tauri::State<WidgetState>, payload: serde_json::Value) -> Result<(), String> {
    *state.0.lock().map_err(|error| error.to_string())? = payload.clone();
    if payload.get("enabled").and_then(|value| value.as_bool()) == Some(false) {
        if let Some(widget) = app.get_webview_window("widget") { let _ = widget.hide(); }
    }
    app.emit_to("widget", "ali-widget-data", payload).map_err(|error| error.to_string())
}
#[tauri::command]
fn get_widget_data(state: tauri::State<WidgetState>) -> Result<serde_json::Value, String> {
    Ok(state.0.lock().map_err(|error| error.to_string())?.clone())
}
#[tauri::command]
fn set_widget_expanded(app: tauri::AppHandle, expanded: bool, note_open: Option<bool>) -> Result<(), String> { place_widget(&app, expanded, note_open.unwrap_or(false)) }
#[tauri::command]
fn minimize_to_widget(app: tauri::AppHandle) -> Result<(), String> {
    app.get_webview_window("main").ok_or("ALI window unavailable")?.minimize().map_err(|error| error.to_string())?;
    if let Some(widget)=app.get_webview_window("widget"){let _=widget.hide();}
    Ok(())
}
#[tauri::command]
fn sync_widget_visibility(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(main) = app.get_webview_window("main") {
        if (main.is_minimized().unwrap_or(false) || !main.is_visible().unwrap_or(true)) && desktop_active() { return Ok(()); }
    }
    if let Some(widget) = app.get_webview_window("widget") { widget.hide().map_err(|error| error.to_string())?; }
    Ok(())
}
#[tauri::command]
fn widget_action(app: tauri::AppHandle, action: String, view: Option<String>, id: Option<String>) -> Result<(), String> {
    match action.as_str() {
        "open" => open_main(&app, view, id),
        "task" => app.emit_to("main", "ali-widget-task", serde_json::json!({"id":id})).map_err(|error| error.to_string()),
        "lock" => app.emit_to("main", "ali-widget-lock", ()).map_err(|error| error.to_string()),
        "quit" => app.emit_to("main", "ali-exit-request", ()).map_err(|error| error.to_string()),
        _ => Err("Unknown widget action".into()),
    }
}
#[tauri::command]
fn quit_app(app: tauri::AppHandle) { app.exit(0); }


#[cfg(windows)]
fn desktop_active() -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow,GetClassNameW,GetWindowThreadProcessId};
    unsafe {let hwnd=GetForegroundWindow();if hwnd.is_null(){return false;}let mut name=[0u16;128];let size=GetClassNameW(hwnd,name.as_mut_ptr(),128);let class=String::from_utf16_lossy(&name[..size.max(0) as usize]);let mut pid=0;GetWindowThreadProcessId(hwnd,&mut pid);class=="Progman"||class=="WorkerW"||pid==std::process::id()}
}
#[cfg(not(windows))]
fn desktop_active()->bool {false}
fn monitor_desktop(app:tauri::AppHandle){
 std::thread::spawn(move||{
 let mut outside_since:Option<std::time::Instant>=None;
 let mut collapsing=false;
 loop {
  std::thread::sleep(std::time::Duration::from_millis(120));
  let Some(main)=app.get_webview_window("main") else{break};
  let Some(widget)=app.get_webview_window("widget") else{break};
  if (main.is_visible().unwrap_or(false)&&!main.is_minimized().unwrap_or(false))||!desktop_active(){let _=widget.hide();outside_since=None;collapsing=false;continue;}
  #[cfg(windows)] unsafe {
   use windows_sys::Win32::{Foundation::POINT,UI::WindowsAndMessaging::GetCursorPos};
   let mut cursor=POINT{x:0,y:0};if GetCursorPos(&mut cursor)==0{continue;}
   let monitor=pointer_monitor(&app).or_else(||widget.primary_monitor().ok().flatten());
   if let Some(monitor)=monitor {
    let center=monitor.position().x+monitor.size().width as i32/2;
    let hotspot=(cursor.x-center).abs()<90&&cursor.y>=monitor.position().y&&cursor.y<monitor.position().y+7;
    let inside=widget.is_visible().unwrap_or(false)&&widget.outer_position().ok().zip(widget.outer_size().ok()).map(|(p,s)|cursor.x>=p.x&&cursor.x<p.x+s.width as i32&&cursor.y>=p.y&&cursor.y<p.y+s.height as i32).unwrap_or(false);
    if !widget.is_visible().unwrap_or(false){let _=show_widget(&app);}
    if hotspot {
      if widget.current_monitor().ok().flatten().map(|m|m.position()!=monitor.position()).unwrap_or(true) {let _=place_widget(&app,true,false);}
      outside_since=None;collapsing=false;let _=widget.emit("ali-widget-expand",());
    }
    else if inside||hotspot {
      outside_since=None;
      if collapsing {collapsing=false;let _=widget.emit("ali-widget-expand",());}
    } else if widget.is_visible().unwrap_or(false) {
      let elapsed=outside_since.get_or_insert_with(std::time::Instant::now).elapsed();
      if elapsed.as_millis()>=300&&!collapsing {collapsing=true;let _=widget.emit("ali-widget-collapse",());}
      if elapsed.as_millis()>=1000 {outside_since=None;collapsing=false;}
    }
   }
  }
 }
 });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(WidgetState::default())
        .manage(installation::InstallationReporter::default())
        .manage(pomodoro::PomodoroState::default())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![installation::installation_tracking_enabled, installation::installation_first_launch, pomodoro::pomodoro_configure, pomodoro::pomodoro_status, pomodoro::pomodoro_action, spotify::spotify_status, spotify::spotify_control, update_widget_data, get_widget_data, set_widget_expanded, minimize_to_widget, sync_widget_visibility, widget_action, quit_app])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "widget", WebviewUrl::App("index.html?widget=1".into()))
                .title("ALI hover widget").inner_size(280.0, 30.0).decorations(false)
                .transparent(true).shadow(false).always_on_top(true).skip_taskbar(true)
                .resizable(false).visible(false).focused(false).build()?;
            let open = MenuItem::with_id(app, "open", "Open ALI", true, None::<&str>)?;
            let lock = MenuItem::with_id(app, "lock", "Lock workspace", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit ALI", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &lock, &quit])?;
            let mut tray = TrayIconBuilder::with_id("ali-tray").tooltip("ALI — Personal Workspace").menu(&menu);
            if let Some(icon) = app.default_window_icon() { tray = tray.icon(icon.clone()); }
            tray.on_menu_event(|app, event| { match event.id.as_ref() {
                "open" => { let _ = open_main(app, None, None); },
                "lock" => { let _ = app.emit_to("main", "ali-widget-lock", ()); },
                "quit" => { let _ = app.emit_to("main", "ali-exit-request", ()); },
                _ => (),
            }}).build(app)?;
            monitor_desktop(app.handle().clone());
            pomodoro::monitor(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" { return; }
            match event {
                tauri::WindowEvent::CloseRequested { api, .. } => {
                    api.prevent_close(); let _ = window.hide();
                },
                tauri::WindowEvent::Focused(true) => {
                    if !window.is_minimized().unwrap_or(false) && window.is_visible().unwrap_or(false) {
                        if let Some(widget) = window.app_handle().get_webview_window("widget") { let _ = widget.hide(); }
                    }
                },
                tauri::WindowEvent::Resized(_) => {
                    if window.is_minimized().unwrap_or(false) { }
                    else if window.is_visible().unwrap_or(false) {
                        if let Some(widget) = window.app_handle().get_webview_window("widget") { let _ = widget.hide(); }
                    }
                },
                _ => (),
            }
        })
        .run(tauri::generate_context!())
        .expect("failed to launch ALI");
}
