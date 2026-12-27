// Engine and tyre sound made in the browser with Web Audio, so there is no
// audio file to license or download. Browsers only allow sound after the
// reader clicks or taps, so it starts from the hero's sound button.
export type CarSound=ReturnType<typeof createCarSound>

export function createCarSound(){
 const context=new AudioContext()
 const master=context.createGain()
 master.gain.value=0
 master.connect(context.destination)

 // Engine: a sawtooth and a square an octave down through a low-pass
 // filter, which together give a deep V8-like rumble.
 const engine=context.createGain()
 engine.gain.value=.0
 const tone=context.createBiquadFilter()
 tone.type='lowpass';tone.Q.value=4
 const high=context.createOscillator(),low=context.createOscillator()
 high.type='sawtooth';low.type='square'
 high.connect(tone);low.connect(tone)
 tone.connect(engine).connect(master)
 // A slow wobble on the pitch, the uneven firing of a big engine at idle.
 const wobble=context.createOscillator(),wobbleDepth=context.createGain()
 wobble.frequency.value=9;wobbleDepth.gain.value=3
 wobble.connect(wobbleDepth);wobbleDepth.connect(high.frequency);wobbleDepth.connect(low.frequency)

 // Tyre squeal: white noise through a narrow band-pass filter.
 const noise=context.createBufferSource()
 const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate)
 const data=buffer.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 noise.buffer=buffer;noise.loop=true
 const squeal=context.createBiquadFilter()
 squeal.type='bandpass';squeal.frequency.value=2100;squeal.Q.value=9
 const tyres=context.createGain()
 tyres.gain.value=0
 noise.connect(squeal).connect(tyres).connect(master)

 high.start();low.start();wobble.start();noise.start()

 let on=false
 return {
  get on(){return on},
  // rpm and slip run from 0 to 1; moving says whether the reader is
  // scrolling, so the scene is quiet while it stands still.
  update(rpm:number,slip:number,moving:boolean){
   const now=context.currentTime,ease=.08
   const pitch=38+rpm*150
   high.frequency.setTargetAtTime(pitch,now,ease)
   low.frequency.setTargetAtTime(pitch/2,now,ease)
   tone.frequency.setTargetAtTime(300+rpm*1500,now,ease)
   engine.gain.setTargetAtTime(moving?.16+rpm*.22:.07,now,.15)
   squeal.frequency.setTargetAtTime(1800+slip*700,now,ease)
   tyres.gain.setTargetAtTime(moving?slip*.22:0,now,.06)
  },
  setOn(next:boolean){
   on=next
   if(next)context.resume()
   master.gain.setTargetAtTime(next?.8:0,context.currentTime,.2)
  },
  dispose(){context.close()},
 }
}
