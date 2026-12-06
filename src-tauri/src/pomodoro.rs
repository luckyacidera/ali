use std::{sync::Mutex,time::{Duration,Instant}};
use tauri::{Emitter,Manager};
use tauri_plugin_notification::NotificationExt;

#[derive(Default)]
pub struct PomodoroState(Mutex<Timer>);
struct Timer {phase:&'static str,remaining:Duration,deadline:Option<Instant>,completed:u32,sound:bool,focus_minutes:u64,short_minutes:u64,long_minutes:u64,sessions:u32}
impl Default for Timer {fn default()->Self {Self {phase:"focus",remaining:Duration::from_secs(25*60),deadline:None,completed:0,sound:true,focus_minutes:25,short_minutes:5,long_minutes:15,sessions:4}}}
impl Timer {
 fn duration(&self)->Duration {Duration::from_secs(match self.phase {"short-break"=>self.short_minutes*60,"long-break"=>self.long_minutes*60,_=>self.focus_minutes*60})}
 fn remaining(&self,now:Instant)->Duration {self.deadline.map(|deadline|deadline.saturating_duration_since(now)).unwrap_or(self.remaining)}
 fn snapshot(&self)->serde_json::Value {serde_json::json!({"phase":self.phase,"remainingMs":self.remaining(Instant::now()).as_millis() as u64,"running":self.deadline.is_some(),"completed":self.completed,"sound":self.sound,"config":{"focusMinutes":self.focus_minutes,"shortMinutes":self.short_minutes,"longMinutes":self.long_minutes,"sessions":self.sessions}})}
 fn advance(&mut self,completed:bool){
  self.phase=if self.phase=="focus" {if completed {self.completed+=1;}if completed&&self.completed>0&&self.completed%self.sessions==0 {"long-break"}else{"short-break"}}else{"focus"};
  self.deadline=None;self.remaining=self.duration();
 }
 fn finish_due(&mut self,now:Instant)->Option<&'static str>{
  if self.deadline.map(|deadline|now>=deadline).unwrap_or(false){let phase=self.phase;self.advance(true);Some(phase)}else{None}
 }
}
fn valid_config(focus:u64,short:u64,long:u64,sessions:u32)->bool {(1..=180).contains(&focus)&&(1..=60).contains(&short)&&(1..=120).contains(&long)&&(1..=12).contains(&sessions)}
fn configure(timer:&mut Timer,focus:u64,short:u64,long:u64,sessions:u32){timer.focus_minutes=focus;timer.short_minutes=short;timer.long_minutes=long;timer.sessions=sessions;timer.phase="focus";timer.deadline=None;timer.completed=0;timer.remaining=timer.duration();}
#[tauri::command]
pub fn pomodoro_configure(app:tauri::AppHandle,state:tauri::State<PomodoroState>,focus_minutes:u64,short_minutes:u64,long_minutes:u64,sessions:u32)->Result<serde_json::Value,String>{
 if !valid_config(focus_minutes,short_minutes,long_minutes,sessions){return Err("Use focus 1–180 min, short break 1–60 min, long break 1–120 min and 1–12 sessions.".into());}
 let path=app.path().app_data_dir().map_err(|error|error.to_string())?;
 std::fs::create_dir_all(&path).map_err(|error|error.to_string())?;
 let config=serde_json::json!({"focusMinutes":focus_minutes,"shortMinutes":short_minutes,"longMinutes":long_minutes,"sessions":sessions});
 let temporary=path.join("pomodoro-settings.tmp");
 std::fs::write(&temporary,config.to_string()).map_err(|error|error.to_string())?;
 std::fs::rename(temporary,path.join("pomodoro-settings.json")).map_err(|error|error.to_string())?;
 let mut timer=state.0.lock().map_err(|error|error.to_string())?;
 configure(&mut timer,focus_minutes,short_minutes,long_minutes,sessions);let snapshot=timer.snapshot();drop(timer);
 let _=app.emit_to("widget","ali-pomodoro",snapshot.clone());Ok(snapshot)
}
fn restore_config(app:&tauri::AppHandle){
 let read=||->Option<(u64,u64,u64,u32)>{let path=app.path().app_data_dir().ok()?.join("pomodoro-settings.json");let config:serde_json::Value=serde_json::from_str(&std::fs::read_to_string(path).ok()?).ok()?;let values=(config["focusMinutes"].as_u64()?,config["shortMinutes"].as_u64()?,config["longMinutes"].as_u64()?,u32::try_from(config["sessions"].as_u64()?).ok()?);valid_config(values.0,values.1,values.2,values.3).then_some(values)};
 if let Some((focus,short,long,sessions))=read(){if let Ok(mut timer)=app.state::<PomodoroState>().0.lock(){configure(&mut timer,focus,short,long,sessions);}}
}
#[tauri::command]
pub fn pomodoro_status(state:tauri::State<PomodoroState>)->Result<serde_json::Value,String>{Ok(state.0.lock().map_err(|error|error.to_string())?.snapshot())}
#[tauri::command]
pub fn pomodoro_action(app:tauri::AppHandle,state:tauri::State<PomodoroState>,action:String)->Result<serde_json::Value,String>{
 let mut timer=state.0.lock().map_err(|error|error.to_string())?;
 match action.as_str(){
  "start"=>{if timer.deadline.is_none(){timer.deadline=Some(Instant::now()+timer.remaining);}},
  "pause"=>{timer.remaining=timer.remaining(Instant::now());timer.deadline=None;},
  "reset"=>{timer.deadline=None;timer.remaining=timer.duration();},
  "skip"=>timer.advance(false),
  "sound"=>timer.sound=!timer.sound,
  _=>return Err("Unknown timer action".into())
 }
 let snapshot=timer.snapshot();drop(timer);
 let _=app.emit_to("widget","ali-pomodoro",snapshot.clone());Ok(snapshot)
}
pub fn monitor(app:tauri::AppHandle){restore_config(&app);std::thread::spawn(move||loop{
 std::thread::sleep(Duration::from_millis(250));
 let state=app.state::<PomodoroState>();
 let Ok(mut timer)=state.0.lock()else{continue};
 let Some(phase)=timer.finish_due(Instant::now())else{continue};
 let sound=timer.sound;let snapshot=timer.snapshot();let break_minutes=if timer.phase=="long-break"{timer.long_minutes}else{timer.short_minutes};drop(timer);
 let _=app.emit_to("widget","ali-pomodoro",snapshot);
 let body=if phase=="focus" {format!("Focus session complete. Time for a {}-minute break.",break_minutes)}else{"Break complete. Ready for your next focus session?".into()};
 let _=app.notification().builder().title("ALI Â· Focus timer").body(&body).show();
 #[cfg(windows)] if sound {std::thread::spawn(||unsafe {for frequency in [660,880,1046]{windows_sys::Win32::System::Diagnostics::Debug::Beep(frequency,180);std::thread::sleep(Duration::from_millis(80));}});}
 #[cfg(not(windows))] let _=sound;
});}

#[cfg(test)]
mod tests {
 use super::*;
 #[test]fn custom_configuration_resets_cycle_and_controls_break_schedule(){let mut timer=Timer::default();configure(&mut timer,10,2,8,3);assert_eq!(timer.remaining,Duration::from_secs(600));for _ in 0..3 {timer.phase="focus";timer.advance(true);}assert_eq!(timer.phase,"long-break");assert_eq!(timer.remaining,Duration::from_secs(480));assert!(!valid_config(0,5,15,4));assert!(!valid_config(25,5,15,0));assert!(valid_config(180,60,120,12));}

 #[test]fn timer_finishes_once_and_uses_long_break_after_four_sessions(){let now=Instant::now();let mut timer=Timer::default();for index in 1..=4 {timer.phase="focus";timer.deadline=Some(now);assert_eq!(timer.finish_due(now),Some("focus"));assert_eq!(timer.completed,index);assert_eq!(timer.phase,if index==4 {"long-break"}else{"short-break"});assert_eq!(timer.finish_due(now),None);}assert_eq!(timer.remaining,Duration::from_secs(15*60));}
 #[test]fn elapsed_time_survives_hidden_or_throttled_ui(){let now=Instant::now();let mut timer=Timer::default();timer.deadline=Some(now+Duration::from_secs(1500));assert_eq!(timer.remaining(now+Duration::from_secs(600)),Duration::from_secs(900));assert_eq!(timer.finish_due(now+Duration::from_secs(1600)),Some("focus"));}
 #[test]fn skipping_does_not_count_a_completed_focus_session(){let mut timer=Timer::default();timer.advance(false);assert_eq!(timer.completed,0);assert_eq!(timer.phase,"short-break");timer.advance(false);assert_eq!(timer.phase,"focus");}
}
