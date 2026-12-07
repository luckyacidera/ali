import {useState} from 'react';
import {Music2,Pause,Play,SkipBack,SkipForward} from 'lucide-react';
import {useSpotify} from './SpotifyWidget';

const time=(value:number)=>`${Math.floor(value/60)}:${String(Math.floor(value%60)).padStart(2,'0')}`;
export function DashboardSpotify(){
 const {media,error,busy,control}=useSpotify();
 const [seek,setSeek]=useState<number|null>(null);
 const duration=media.duration||0,position=Math.min(seek??media.position??0,duration);
 function commit(){if(seek!==null){void control('seek',seek);setSeek(null);}}
 return <section className={`panel dashboard-player${media.available?' live':' idle'}${media.playing?'':' paused'}`} aria-label="Dashboard music player">
  {media.available?<><div className="dp-main">
   {media.art?<img className="dp-art" src={media.art} alt="Album artwork"/>:<span className="dp-art dp-placeholder"><Music2 size={24}/></span>}
   <div className="dp-meta"><strong className="dp-title" data-tooltip={media.title}>{media.title||'Untitled track'}</strong><div className="dp-sub"><span className="dp-eq" aria-hidden="true"><b/><b/><b/></span><span data-tooltip={`${media.artist||''} · ${media.source||'Spotify'}`}>{media.artist||'Unknown artist'} · {media.source||'Spotify'}</span></div></div>
   <div className="dp-controls"><button aria-label="Previous Spotify track" disabled={busy||!media.canPrevious} onClick={()=>void control('previous')}><SkipBack size={17}/></button><button className="dp-play" aria-label={media.playing?'Pause Spotify':'Play Spotify'} disabled={busy||!media.canToggle} onClick={()=>void control('toggle')}>{media.playing?<Pause size={17}/>:<Play size={17}/>}</button><button aria-label="Next Spotify track" disabled={busy||!media.canNext} onClick={()=>void control('next')}><SkipForward size={17}/></button></div>
  </div>{duration>0&&<div className="dp-progress"><span>{time(position)}</span><input type="range" aria-label="Seek Spotify playback" min={0} max={duration} step={1} value={position} disabled={busy||!media.canSeek} style={{'--progress':`${position/duration*100}%`} as React.CSSProperties} onChange={event=>setSeek(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit}/><span>−{time(Math.max(0,duration-position))}</span></div>}</>:<><span className="dp-idle-icon"><Music2 size={19}/></span><div><strong>Nothing playing</strong><span>Play music in your browser</span></div></>}
  {error&&<p className="dp-error" role="status">{error}</p>}
 </section>;
}
