use std::{fs::{self,OpenOptions},io::{Read,Write},path::Path,sync::atomic::{AtomicBool,Ordering},time::Duration};
use fs2::FileExt;
use serde_json::{json,Value};
use tauri::Manager;
use uuid::Uuid;

#[derive(Default)]
pub struct InstallationReporter(AtomicBool);

fn endpoint()->Option<String>{
 if cfg!(debug_assertions){return None;}
 validated_endpoint(option_env!("ALI_INSTALL_TRACKING_URL")?)
}
fn validated_endpoint(value:&str)->Option<String>{
 let value=value.trim();
 let url=reqwest::Url::parse(value).ok()?;
 if url.scheme()!="https"||url.host_str().is_none()||!url.username().is_empty()||url.password().is_some()||url.query().is_some()||url.fragment().is_some(){return None;}
 Some(value.to_string())
}

fn save_record(path:&Path,record:&Value)->Result<(),String>{
 let temporary=path.with_file_name(format!("activation-{}.tmp",Uuid::new_v4()));
 let result=(||{let mut file=OpenOptions::new().write(true).create_new(true).open(&temporary).map_err(|error|error.to_string())?;file.write_all(record.to_string().as_bytes()).map_err(|error|error.to_string())?;file.sync_all().map_err(|error|error.to_string())?;drop(file);fs::rename(&temporary,path).map_err(|error|error.to_string())})();
 if result.is_err(){let _=fs::remove_file(&temporary);}result
}

// The file lock serializes independent app processes as well as the UI's StrictMode calls.
fn attempt_report(directory:&Path,version:&str,timestamp:&str,send:impl FnOnce(&Value)->Result<bool,String>)->Result<(),String>{
 fs::create_dir_all(directory).map_err(|error|error.to_string())?;
 let lock=OpenOptions::new().read(true).write(true).create(true).truncate(false).open(directory.join("activation.lock")).map_err(|error|error.to_string())?;
 if lock.try_lock_exclusive().is_err(){return Ok(());}
 let path=directory.join("activation.json");
 let mut record:Value=if path.exists(){
  let bytes=fs::read(&path).map_err(|error|error.to_string())?;
  if bytes.len()>4096{return Err("Invalid activation state".into());}
  let record:Value=serde_json::from_slice(&bytes).map_err(|_|"Invalid activation state")?;
  let id=record["installationId"].as_str().ok_or("Missing installation ID")?;
  let uuid=Uuid::parse_str(id).map_err(|_|"Invalid installation ID")?;
  if uuid.get_version_num()!=4||uuid.to_string()!=id||!record["reported"].is_boolean()||["appVersion","os","timestamp"].iter().any(|key|record[*key].as_str().map(str::is_empty).unwrap_or(true)){return Err("Invalid activation state".into());}
  record
 }else{
  let record=json!({"installationId":Uuid::new_v4().to_string(),"appVersion":version,"os":std::env::consts::OS,"timestamp":timestamp,"reported":false});
  // Never transmit an ID until it has been durably saved for retries.
  save_record(&path,&record)?;record
 };
 if record["reported"]==true{return Ok(());}
 let payload=json!({"event":"install_first_launch","installationId":record["installationId"],"appVersion":record["appVersion"],"os":record["os"],"timestamp":record["timestamp"]});
 if send(&payload)?{record["reported"]=json!(true);save_record(&path,&record)?;}
 Ok(())
}

fn accepted_acknowledgement(bytes:&[u8],payload:&Value)->bool{
 if bytes.len()>4096{return false;}
 let acknowledgement:Value=match serde_json::from_slice(bytes){Ok(value)=>value,Err(_)=>return false};
 acknowledgement["ok"]==true&&acknowledgement["event"]=="install_first_launch"&&acknowledgement["installationId"]==payload["installationId"]
}
fn send_event(endpoint:&str,payload:&Value)->Result<bool,String>{
 let client=reqwest::blocking::Client::builder().https_only(true).redirect(reqwest::redirect::Policy::none()).connect_timeout(Duration::from_secs(3)).timeout(Duration::from_secs(8)).user_agent(concat!("ALI/",env!("CARGO_PKG_VERSION"))).build().map_err(|error|error.to_string())?;
 let response=client.post(endpoint).json(payload).send().map_err(|error|error.to_string())?;
 if !response.status().is_success(){return Ok(false);}
 let mut bytes=Vec::new();response.take(4097).read_to_end(&mut bytes).map_err(|error|error.to_string())?;
 Ok(accepted_acknowledgement(&bytes,payload))
}

#[tauri::command]
pub fn installation_tracking_enabled()->bool {endpoint().is_some()}

#[tauri::command]
pub fn installation_first_launch(app:tauri::AppHandle,window:tauri::WebviewWindow,state:tauri::State<InstallationReporter>){
 if window.label()!="main"{return;}
 let Some(endpoint)=endpoint()else{return};
 if state.0.swap(true,Ordering::AcqRel){return;}
 // No disk I/O or network is awaited by the UI or Tauri startup path.
 tauri::async_runtime::spawn_blocking(move||{
  let Ok(directory)=app.path().app_data_dir()else{return};
  let Ok(timestamp)=time::OffsetDateTime::now_utc().format(&time::format_description::well_known::Rfc3339)else{return};
  let _=attempt_report(&directory,&app.package_info().version.to_string(),&timestamp,|payload|send_event(&endpoint,payload));
 });
}

#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn only_https_endpoints_without_credentials_or_query_strings_are_allowed(){assert!(validated_endpoint("https://example.test/v1/events").is_some());for value in ["http://example.test/v1/events","https://user:password@example.test/v1/events","https://example.test/v1/events?token=private","https://example.test/#fragment","not-a-url"]{assert!(validated_endpoint(value).is_none());}}
 #[test]fn server_acknowledgement_must_match_the_event_and_installation(){let payload=json!({"installationId":"test-id"});let ok=json!({"ok":true,"event":"install_first_launch","installationId":"test-id"});assert!(accepted_acknowledgement(ok.to_string().as_bytes(),&payload));for invalid in [json!({"ok":true}),json!({"ok":true,"event":"install_first_launch","installationId":"another-id"}),json!({"ok":false,"event":"install_first_launch","installationId":"test-id"})]{assert!(!accepted_acknowledgement(invalid.to_string().as_bytes(),&payload));}assert!(!accepted_acknowledgement(b"not JSON",&payload));}
 #[test]fn independent_app_processes_cannot_send_at_the_same_time(){let dir=directory();let copy=dir.clone();let(started_tx,started_rx)=std::sync::mpsc::channel();let(release_tx,release_rx)=std::sync::mpsc::channel();let worker=std::thread::spawn(move||attempt_report(&copy,"3.8.0","2026-12-07T00:00:00Z",|_|{started_tx.send(()).unwrap();release_rx.recv().unwrap();Ok(true)}));started_rx.recv().unwrap();attempt_report(&dir,"3.8.0","2026-12-07T00:00:00Z",|_|panic!("File lock must suppress concurrent sending")).unwrap();release_tx.send(()).unwrap();worker.join().unwrap().unwrap();fs::remove_dir_all(dir).unwrap();}

 fn directory()->std::path::PathBuf {std::env::temp_dir().join(format!("ali-install-test-{}",Uuid::new_v4()))}
 #[test]fn retries_keep_the_id_and_original_event_until_acknowledged(){let dir=directory();let mut first=Value::Null;attempt_report(&dir,"3.8.0","2026-12-07T00:00:00Z",|payload|{first=payload.clone();Ok(false)}).unwrap();assert_eq!(serde_json::from_slice::<Value>(&fs::read(dir.join("activation.json")).unwrap()).unwrap()["reported"],false);attempt_report(&dir,"3.9.0","2026-12-08T00:00:00Z",|payload|{assert_eq!(*payload,first);Ok(true)}).unwrap();attempt_report(&dir,"4.0.0","2026-12-09T00:00:00Z",|_|panic!("Acknowledged event must never be sent again")).unwrap();fs::remove_dir_all(dir).unwrap();}
 #[test]fn failed_request_is_retryable_and_contains_only_allowed_fields(){let dir=directory();assert!(attempt_report(&dir,"3.8.0","2026-12-07T00:00:00Z",|payload|{assert_eq!(payload.as_object().unwrap().len(),5);assert_eq!(payload["event"],"install_first_launch");Err("offline".into())}).is_err());attempt_report(&dir,"3.8.0","2026-12-07T01:00:00Z",|_|Ok(true)).unwrap();fs::remove_dir_all(dir).unwrap();}
 #[test]fn damaged_state_does_not_silently_generate_another_installation(){let dir=directory();fs::create_dir_all(&dir).unwrap();fs::write(dir.join("activation.json"),b"damaged").unwrap();assert!(attempt_report(&dir,"3.8.0","2026-12-07T00:00:00Z",|_|panic!("Must not send invalid state")).is_err());fs::remove_dir_all(dir).unwrap();}
}
