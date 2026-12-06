#[cfg(windows)]
fn session() -> windows::core::Result<Option<windows::Media::Control::GlobalSystemMediaTransportControlsSession>> {
    use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;
    let manager=GlobalSystemMediaTransportControlsSessionManager::RequestAsync()?.join()?;
    for session in manager.GetSessions()? {
        if session.SourceAppUserModelId()?.to_string().to_lowercase().contains("spotify") {return Ok(Some(session));}
    }
    // Spotify web/PWA sessions are published under their browser's app ID.
    if let Ok(current)=manager.GetCurrentSession() {
        let id=current.SourceAppUserModelId()?.to_string().to_lowercase();
        if ["chrome","msedge","firefox","brave","opera"].iter().any(|browser|id.contains(browser)) {
            return Ok(Some(current));
        }
    }
    Ok(None)
}

#[tauri::command]
pub async fn spotify_status() -> Result<serde_json::Value,String> {
    tauri::async_runtime::spawn_blocking(|| {
        #[cfg(windows)] {
            use windows::{Media::Control::GlobalSystemMediaTransportControlsSessionPlaybackStatus,Storage::Streams::DataReader};
            use base64::Engine;
            let read=||->windows::core::Result<serde_json::Value>{
                let Some(session)=session()? else{return Ok(serde_json::json!({"available":false}));};
                let properties=session.TryGetMediaPropertiesAsync()?.join()?;
                let info=session.GetPlaybackInfo()?;
                let controls=info.Controls()?;
                let timeline=session.GetTimelineProperties().ok();
                let start=timeline.as_ref().and_then(|t|t.StartTime().ok()).map(|t|t.Duration).unwrap_or(0);
                let duration=timeline.as_ref().and_then(|t|t.EndTime().ok()).map(|t|(t.Duration-start).max(0) as f64/10_000_000.0).unwrap_or(0.0);
                let position=timeline.as_ref().and_then(|t|t.Position().ok()).map(|t|(t.Duration-start).max(0) as f64/10_000_000.0).unwrap_or(0.0);
                let mut art=String::new();
                if let Ok(thumbnail)=properties.Thumbnail() {
                    if let Ok(stream)=thumbnail.OpenReadAsync().and_then(|op|op.join()) {
                        let size=stream.Size().unwrap_or(0);
                        if size>0&&size<=2_000_000 {
                            if let Ok(reader)=DataReader::CreateDataReader(&stream) {
                                if reader.LoadAsync(size as u32).and_then(|op|op.join()).is_ok() {
                                    let mut bytes=vec![0;size as usize];
                                    if reader.ReadBytes(&mut bytes).is_ok(){art=format!("data:{};base64,{}",stream.ContentType().map(|v|v.to_string()).unwrap_or_else(|_|"image/jpeg".into()),base64::engine::general_purpose::STANDARD.encode(bytes));}
                                }
                            }
                        }
                    }
                }
                Ok(serde_json::json!({"available":true,"source":if session.SourceAppUserModelId()?.to_string().to_lowercase().contains("spotify"){"Spotify"}else{"Browser media"},"title":properties.Title()?.to_string(),"artist":properties.Artist()?.to_string(),"art":art,"playing":info.PlaybackStatus()?==GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing,"position":position,"duration":duration,"canSeek":controls.IsPlaybackPositionEnabled()?,"canToggle":controls.IsPlayPauseToggleEnabled()?,"canNext":controls.IsNextEnabled()?,"canPrevious":controls.IsPreviousEnabled()?}))
            };
            read().map_err(|error|error.to_string())
        }
        #[cfg(not(windows))] {Ok(serde_json::json!({"available":false}))}
    }).await.map_err(|error|error.to_string())?
}

#[tauri::command]
pub async fn spotify_control(action:String,position:Option<f64>)->Result<(),String>{
    tauri::async_runtime::spawn_blocking(move||{
        #[cfg(windows)] {
            let session=session().map_err(|error|error.to_string())?.ok_or("Open Spotify and play a song first.")?;
            let operation=match action.as_str(){"seek"=>{let value=position.filter(|value|value.is_finite()&&*value>=0.0).ok_or("Invalid playback position")?;let timeline=session.GetTimelineProperties().map_err(|e|e.to_string())?;let start=timeline.StartTime().map_err(|e|e.to_string())?.Duration;let end=timeline.EndTime().map_err(|e|e.to_string())?.Duration;session.TryChangePlaybackPositionAsync((start+(value*10_000_000.0) as i64).clamp(start,end.max(start)))},"toggle"=>session.TryTogglePlayPauseAsync(),"next"=>session.TrySkipNextAsync(),"previous"=>session.TrySkipPreviousAsync(),_=>return Err("Unknown playback action".into())};
            if operation.and_then(|op|op.join()).map_err(|error|error.to_string())? {Ok(())} else {Err("Spotify could not complete this action.".into())}
        }
        #[cfg(not(windows))] {let _=action;Err("Spotify controls require Windows.".into())}
    }).await.map_err(|error|error.to_string())?
}
