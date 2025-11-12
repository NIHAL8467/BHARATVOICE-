import React, { useMemo, useState, useRef, useCallback, useEffect } from "react";
import ReactDOM from "react-dom/client";
import { motion, AnimatePresence } from "framer-motion";
import { GoogleGenAI, Modality } from "@google/genai";
import {
  Sparkles, LayoutDashboard, AudioLines, Mic, Users, FolderClock, Webhook, FileAudio, Film, Settings, ListMusic, Download, MicVocal, Info, Upload, Video, User, Bell, ChevronsUpDown, Library, BotMessageSquare, Sun, Moon, LogOut, ChevronDown, CheckCircle, XCircle, AlertTriangle, PlayCircle, PlusCircle, Check, ArrowRight, ShieldCheck, Zap, Workflow, Search
} from "lucide-react";

declare var lamejs: any;

// --- API CLIENT ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- HELPERS ---
const cn = (...classes) => classes.filter(Boolean).join(' ');
function toggleTheme() { const d = document.documentElement; const next = d.dataset.theme === "dark" ? "light" : "dark"; d.dataset.theme = next; localStorage.setItem("bv-theme", next); }

// --- AUDIO HELPERS ---
function encode(bytes) { let binary = ''; const len = bytes.byteLength; for (let i = 0; i < len; i++) { binary += String.fromCharCode(bytes[i]); } return btoa(binary); }
function createBlob(data) { const l = data.length; const int16 = new Int16Array(l); for (let i = 0; i < l; i++) { int16[i] = data[i] * 32768; } return { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000', }; }
function decode(base64) { const binaryString = atob(base64); const len = binaryString.length; const bytes = new Uint8Array(len); for (let i = 0; i < len; i++) { bytes[i] = binaryString.charCodeAt(i); } return bytes; }
function generateBeepPCM(duration = 0.2, freq = 440, sampleRate = 24000) { const numSamples = Math.floor(duration * sampleRate); const pcmData = new Int16Array(numSamples); for (let i = 0; i < numSamples; i++) { const t = i / sampleRate; const amplitude = Math.pow(1 - (i / numSamples), 2); const sample = Math.sin(2 * Math.PI * freq * t) * amplitude; pcmData[i] = sample * 32767; } return new Uint8Array(pcmData.buffer); }
function pcmToMp3Blob(pcmData, sampleRate = 24000) { const mp3encoder = new lamejs.Mp3Encoder(1, sampleRate, 128); const samples = pcmData; const sampleBlockSize = 1152; const mp3Data = []; for (let i = 0; i < samples.length; i += sampleBlockSize) { const sampleChunk = samples.subarray(i, i + sampleBlockSize); const mp3buf = mp3encoder.encodeBuffer(sampleChunk); if (mp3buf.length > 0) { mp3Data.push(mp3buf); } } const mp3buf = mp3encoder.flush(); if (mp3buf.length > 0) { mp3Data.push(mp3buf); } return new Blob(mp3Data, { type: 'audio/mpeg' }); }

// --- THEME-AWARE COMPONENTS ---
const Button = ({ className = '', variant = 'primary', size = 'default', ...props }) => {
  const base = "inline-flex items-center justify-center rounded-lg text-sm font-semibold transition-all duration-200 ease-bv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus:ring-offset-surface-bg disabled:pointer-events-none disabled:opacity-60";
  const variants = {
    primary: "text-white bg-brand-accent hover:opacity-90 shadow",
    secondary: "bg-surface-muted text-text hover:bg-border",
    ghost: "bg-transparent text-text-muted hover:bg-surface-muted hover:text-text",
  };
  const sizes = { default: "h-10 px-4", sm: "h-9 px-3 text-xs", icon: "h-10 w-10" };
  return <button className={cn(base, variants[variant], sizes[size], className)} {...props} />;
};
const GradientButton = ({ className = '', ...props }) => <button className={cn("text-white transition-all duration-200 ease-bv hover:shadow-lg hover:opacity-95", className)} style={{ background: 'var(--bv-grad)' }} {...props} />;
const Card = ({ className = '', ...props }) => <div className={cn("rounded-2xl border border-border bg-surface-panel shadow-sm", className)} {...props} />;
const CardHeader = ({ className = '', ...props }) => <div className={cn("flex flex-col space-y-1.5 p-6", className)} {...props} />;
const CardTitle = ({ className = '', ...props }) => <h3 className={cn("text-lg font-semibold leading-none tracking-tight text-text flex items-center gap-3", className)} {...props} />;
const CardDescription = ({ className = '', ...props }) => <p className={cn("text-sm text-text-muted", className)} {...props} />;
const CardContent = ({ className = '', ...props }) => <div className={cn("p-6 pt-0", className)} {...props} />;
const Input = ({ className = '', ...props }) => <input className={cn("flex h-10 w-full rounded-md border border-border bg-surface-muted px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-brand-accent focus:outline-none focus:ring-1 focus:ring-brand-accent", className)} {...props} />;
const Textarea = ({ className = '', ...props }) => <textarea className={cn("flex w-full rounded-md border border-border bg-surface-muted px-3 py-2 text-sm text-text placeholder:text-text-muted focus:border-brand-accent focus:outline-none focus:ring-1 focus:ring-brand-accent", className)} {...props} />;
const Label = ({ className = '', ...props }) => <label className={cn("text-xs font-semibold text-text-muted uppercase tracking-wider", className)} {...props} />;
const Select = ({ className = '', ...props }) => <select className={cn("flex h-10 w-full items-center justify-between rounded-md border border-border bg-surface-muted px-3 py-2 text-sm text-text", className)} {...props} />;
// FIX: Made the `children` prop optional to resolve TypeScript errors where the component was allegedly used without children.
const Tooltip = ({ content, children }: { content: string, children?: React.ReactNode }) => (<div className="relative group flex justify-center"><span className="absolute bottom-full mb-2 hidden group-hover:block w-max bg-text text-white dark:text-text text-xs rounded-md px-2 py-1 shadow-lg z-20">{content}</span>{children}</div>);

// --- STUDIO UI COMPONENTS ---
function LiveWaveform({ active }) {
  const ref = useRef(null);
  useEffect(() => { if (!active) return; let animationFrameId, time = 0; const animate = () => { time += 0.1; if (ref.current) { const bars = ref.current.children; for (let i = 0; i < bars.length; i++) { const height = Math.max(4, Math.sin(i * 0.2 + time) * 20 + 25); bars[i].style.height = `${height}px`; } } animationFrameId = requestAnimationFrame(animate); }; animate(); return () => cancelAnimationFrame(animationFrameId); }, [active]);
  return (<div className="mt-4 h-24 w-full rounded-xl bg-surface-muted p-3"><div ref={ref} className="h-full w-full rounded-lg px-3 flex items-center justify-center gap-1 overflow-hidden">{active ? Array.from({ length: 64 }).map((_, i) => (<div key={i} style={{ height: 4 }} className="w-1.5 rounded-full bg-gradient-to-t from-brand-accent/60 to-brand-accent" />)) : <p className="text-text-muted text-sm">Preview will appear here</p>}</div></div>);
}

// --- STUDIO FEATURE PANELS ---
function TTSPanel() {
  const [script, setScript] = useState("Hello! Welcome to BharatVoice Studio, a new text-to-speech experience powered by Gemini.");
  const [voice, setVoice] = useState("Kore");
  const [preset, setPreset] = useState("documentary");
  const [busy, setBusy] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const audioPlayerRef = useRef(null);
  const [isRecording, setIsRecording] = useState(false);
  const sessionRef = useRef(null);
  const inputAudioContextRef = useRef(null);
  const scriptProcessorRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaStreamSourceRef = useRef(null);
  
  const VOICES = [{ id: "Kore", label: "Arav (Male, Indian)" }, { id: "Puck", label: "Rohan (Male, Indian)" }, { id: "Fenrir", label: "Vikram (Male, Indian)" }, { id: "Charon", label: "Priya (Female, Indian)" }, { id: "Zephyr", label: "Diya (Female, Child)" }];
  const STYLE_PRESETS = [{ id: "neutral", label: "Neutral" }, { id: "news", label: "Newsreader" }, { id: "documentary", label: "Documentary" }, { id: "conversational", label: "Conversational" }, { id: "energetic", label: "Energetic" }, { id: "calm", label: "Calm" }];

  useEffect(() => { return () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }; }, [audioUrl]);
  useEffect(() => { if (audioUrl && audioPlayerRef.current) { audioPlayerRef.current.play().catch(e => console.warn("Autoplay was prevented.")); } }, [audioUrl]);

  const stopRecording = useCallback(() => { if (sessionRef.current) { sessionRef.current.close(); sessionRef.current = null; } if (scriptProcessorRef.current) { scriptProcessorRef.current.disconnect(); scriptProcessorRef.current = null; } if (mediaStreamSourceRef.current) { mediaStreamSourceRef.current.disconnect(); mediaStreamSourceRef.current = null; } if (mediaStreamRef.current) { mediaStreamRef.current.getTracks().forEach((track) => track.stop()); mediaStreamRef.current = null; } if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') { inputAudioContextRef.current.close().catch(console.error); inputAudioContextRef.current = null; } setIsRecording(false); }, []);
  const handleToggleRecording = useCallback(async () => {
    if (isRecording) { stopRecording(); return; }
    setScript(''); setIsRecording(true);
    try {
      if (!inputAudioContextRef.current || inputAudioContextRef.current.state === 'closed') { inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 }); }
      mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: { onopen: () => { if (!inputAudioContextRef.current || !mediaStreamRef.current) return; mediaStreamSourceRef.current = inputAudioContextRef.current.createMediaStreamSource(mediaStreamRef.current); scriptProcessorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1); scriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => { const inputData = audioProcessingEvent.inputBuffer.getChannelData(0); const pcmBlob = createBlob(inputData); sessionPromise.then((session) => { if (session) session.sendRealtimeInput({ media: pcmBlob }); }); }; mediaStreamSourceRef.current.connect(scriptProcessorRef.current); scriptProcessorRef.current.connect(inputAudioContextRef.current.destination); }, onmessage: (message) => { if (message.serverContent?.inputTranscription) setScript((prev) => prev + message.serverContent.inputTranscription.text); if (message.serverContent?.turnComplete) setScript((prev) => prev.trim() + ' '); }, onerror: (e) => { console.error('Live session error:', e); stopRecording(); }, onclose: () => setIsRecording(false), }, config: { responseModalities: [Modality.AUDIO], inputAudioTranscription: {} },
      });
      sessionPromise.then(session => { sessionRef.current = session; }).catch(err => { console.error("Failed to connect live session:", err); stopRecording(); });
    } catch (error) { console.error("Could not access microphone.", error); alert("Microphone permission was denied. Please allow microphone access in your browser's site settings."); stopRecording(); }
  }, [isRecording, stopRecording]);
  const generate = async () => {
    if (!script) return;
    setBusy(true); setAudioUrl(null);
    try {
      const response = await ai.models.generateContent({ model: "gemini-2.5-flash-preview-tts", contents: [{ parts: [{ text: `Say with a ${preset} tone: ${script}` }] }], config: { responseModalities: [Modality.AUDIO], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }, });
      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) { const audioBytes = decode(base64Audio); const pcmData = new Int16Array(audioBytes.buffer); const mp3Blob = pcmToMp3Blob(pcmData); const url = URL.createObjectURL(mp3Blob); setAudioUrl(url); }
    } catch (error) { console.error("Error generating audio:", error); alert("Audio generation failed. A fallback sound will be played."); const beepBytes = generateBeepPCM(); const pcmData = new Int16Array(beepBytes.buffer); const mp3Blob = pcmToMp3Blob(pcmData); const url = URL.createObjectURL(mp3Blob); setAudioUrl(url); } finally { setBusy(false); }
  };
  return (<div className="grid grid-cols-1 lg:grid-cols-3 gap-6"><div className="lg:col-span-2 space-y-6"><Card><CardHeader><CardTitle><FileAudio className="h-5 w-5 text-brand-accent" />Script Editor</CardTitle></CardHeader><CardContent><div className="relative"><Textarea value={script} onChange={(e) => setScript(e.target.value)} placeholder="Enter your script here..." className="h-48 resize-none pr-14" disabled={isRecording} aria-label="Script input" /><div className="absolute bottom-3 right-3"><Tooltip content={isRecording ? "Stop recording" : "Record from microphone"}><Button variant={isRecording ? 'danger' : 'secondary'} size="icon" onClick={handleToggleRecording} className={cn("!rounded-full", isRecording && 'animate-pulse')}><Mic className="h-5 w-5" /></Button></Tooltip></div></div><LiveWaveform active={busy || isRecording} /></CardContent></Card></div><div className="space-y-6"><Card><CardHeader><CardTitle><ListMusic className="h-5 w-5 text-brand-accent" />Voice Configuration</CardTitle></CardHeader><CardContent className="space-y-4"><div><Label htmlFor="voice-select">Voice Model</Label><Select id="voice-select" value={voice} onChange={(e) => setVoice(e.target.value)} disabled={isRecording}>{VOICES.map(v => <option key={v.id + v.label} value={v.id}>{v.label}</option>)}</Select></div><div><Label htmlFor="preset-select">Style Preset</Label><Select id="preset-select" value={preset} onChange={(e) => setPreset(e.target.value)} disabled={isRecording}>{STYLE_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</Select></div></CardContent></Card><Card><CardHeader><CardTitle><Sparkles className="h-5 w-5 text-brand-accent" />Generate</CardTitle></CardHeader><CardContent><Button onClick={generate} disabled={busy || !script || isRecording} className="w-full"><Sparkles className="mr-2 h-4 w-4" />{busy ? 'Generating...' : 'Generate Audio'}</Button></CardContent></Card><AnimatePresence>{audioUrl && (<motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}><Card><CardHeader><div className="flex items-center justify-between w-full"><CardTitle><AudioLines className="h-5 w-5 text-brand-accent" />Playback</CardTitle><a href={audioUrl} download={`bharatvoice_${Date.now()}.mp3`}><Button variant="secondary" size="sm"><Download className="mr-1.5 h-4 w-4" />Download</Button></a></div></CardHeader><CardContent><audio ref={audioPlayerRef} controls src={audioUrl} className="w-full" /></CardContent></Card></motion.div>)}</AnimatePresence></div></div>);
}
function VoiceClonePanel() {
  const [step, setStep] = useState(1);
  const [file, setFile] = useState(null);
  return (<div className="max-w-3xl mx-auto"><Card><CardHeader><CardTitle><MicVocal className="h-5 w-5 text-brand-accent" />Create a New Voice Clone</CardTitle><CardDescription>Follow the steps to create a high-fidelity clone of a voice.</CardDescription></CardHeader><CardContent><div className="space-y-6">{(step === 1 && <><div><Label>Step 1: Voice Consent</Label><div className="p-4 mt-2 border border-border rounded-lg bg-surface-muted space-y-3 text-sm text-text-muted"><p>I hereby confirm that I have all necessary rights and permissions to use the voice samples I am about to upload.</p><div className="flex items-center space-x-2"><input type="checkbox" id="consent" className="rounded border-border text-brand-accent focus:ring-brand-accent" /><label htmlFor="consent" className="text-sm font-medium text-text">I agree to the terms and conditions.</label></div></div></div><Button onClick={() => setStep(2)} className="w-full">Continue to Upload</Button></>)} {(step === 2 && <><div><Label>Step 2: Upload Samples</Label><div className="mt-2 flex justify-center rounded-lg border-2 border-dashed border-border px-6 py-10 bg-surface-muted"><div className="text-center"><Mic className="mx-auto h-12 w-12 text-text-muted" /><h3 className="mt-2 text-sm font-semibold text-text">Click to upload or drag and drop</h3><p className="text-xs text-text-muted">High-quality WAV, FLAC, or MP3 files (min. 5 minutes total)</p></div></div></div><div className="flex gap-4"><Button variant="secondary" onClick={() => setStep(1)} className="w-full">Back</Button><Button onClick={() => setStep(3)} className="w-full">Start Cloning</Button></div></>)} {(step === 3 && <><div><Label>Step 3: Cloning in Progress</Label><div className="mt-2 p-6 text-center border border-border rounded-lg bg-surface-muted"><h3 className="text-lg font-semibold text-text">Your new voice is being created...</h3><p className="text-sm text-text-muted mt-1">This process may take up to an hour. We'll notify you when it's ready.</p><div className="w-full bg-border rounded-full h-2.5 mt-6"><div className="bg-brand-accent h-2.5 rounded-full w-[45%]"></div></div></div></div><Button variant="secondary" onClick={() => setStep(1)} className="w-full">Create Another Voice</Button></>)}</div></CardContent></Card></div>);
}
function HistoryPanel() {
  const [loading, setLoading] = useState(true);
  useEffect(() => { const timer = setTimeout(() => setLoading(false), 1500); return () => clearTimeout(timer); }, []);
  const FAKE_HISTORY = [ {id: 1, status: 'Completed', date: '2 hours ago', text: 'Welcome to BharatVoice Studio...', voice: 'Arav', duration: '0:07'}, {id: 2, status: 'Failed', date: '1 day ago', text: 'This is a test script for the new feature...', voice: 'Priya', duration: '0:22'}, {id: 3, status: 'Completed', date: '3 days ago', text: 'Another audio generation for my project.', voice: 'Rohan', duration: '1:15'}, {id: 4, status: 'Completed', date: '1 week ago', text: 'Exploring the different voice styles available.', voice: 'Diya', duration: '0:45'}, ];
  return (<Card><CardHeader><CardTitle><FolderClock className="h-5 w-5 text-brand-accent" />Generation History</CardTitle><CardDescription>Review, preview, and download all your previously generated audio files.</CardDescription></CardHeader><CardContent><div className="space-y-4">{loading ? Array.from({ length: 4 }).map((_, i) => (<div key={i} className="flex items-center gap-4 p-4 rounded-lg bg-surface-muted"><div className="bv-skeleton h-10 w-10 rounded-full" /><div className="flex-1 space-y-2"><div className="bv-skeleton h-4 w-3/4 rounded" /><div className="bv-skeleton h-3 w-1/2 rounded" /></div><div className="bv-skeleton h-8 w-24 rounded-md" /></div>)) : FAKE_HISTORY.map(item => (<div key={item.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-lg bg-surface-muted hover:bg-border transition-colors duration-200"><div className="flex items-center gap-4 flex-1"><div className={cn("p-2.5 rounded-full", item.status === 'Completed' ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger')}><CheckCircle className="h-5 w-5" /></div><div className="flex-1"><p className="text-sm font-semibold text-text line-clamp-1">"{item.text}"</p><p className="text-xs text-text-muted">{item.date} &middot; {item.voice} &middot; {item.duration}</p></div></div><div className="flex items-center gap-2 self-end sm:self-center"><Button size="sm" variant="secondary">Preview</Button><Button size="sm">Download</Button></div></div>))}</div></CardContent></Card>);
}

// --- STUDIO APP ---
function StudioApp() {
  const [activeTab, setActiveTab] = useState("tts");
  const TABS = {
    tts: { label: "Text to Speech", icon: AudioLines, panel: TTSPanel },
    clone: { label: "Voice Clone", icon: MicVocal, panel: VoiceClonePanel },
    multi: { label: "Multi-Speaker", icon: Users, panel: () => <div className="text-center p-8"><h2 className="text-xl font-bold">Coming Soon</h2></div> },
    dubbing: { label: "Video Dubbing", icon: Film, panel: () => <div className="text-center p-8"><h2 className="text-xl font-bold">Coming Soon</h2></div> },
    library: { label: "Voice Library", icon: Library, panel: () => <div className="text-center p-8"><h2 className="text-xl font-bold">Coming Soon</h2></div> },
    history: { label: "History", icon: FolderClock, panel: HistoryPanel },
    api: { label: "API & Automation", icon: Webhook, panel: () => <div className="text-center p-8"><h2 className="text-xl font-bold">Coming Soon</h2></div> },
  };
  const ActivePanel = TABS[activeTab].panel;
  // FIX: Removed explicit prop types to prevent conflict with React's special `key` prop.
  const NavItem = ({ id, icon: Icon, label }) => ( <button onClick={() => setActiveTab(id)} className={cn('group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200 ease-bv', activeTab === id ? `bg-brand-accent/10 text-brand-accent` : "text-text-muted hover:bg-surface-muted hover:text-text")}> <Icon className={cn('h-5 w-5', activeTab === id ? "text-brand-accent" : "text-text-muted group-hover:text-text")} /> <span>{label}</span> </button> );
  const Sidebar = () => ( <aside className="hidden lg:flex flex-col gap-8 bg-surface-panel border-r border-border p-4"> <div className="flex items-center gap-2.5 text-xl font-bold px-2"> <BotMessageSquare className="h-7 w-7" style={{ color: 'var(--bv-accent)'}}/> <span className="gradient-text">BharatVoice</span> </div> <nav className="flex flex-col gap-1.5">{Object.entries(TABS).map(([key, { label, icon }]) => (<NavItem key={key} id={key} icon={icon} label={label} />))}</nav> <div className="mt-auto"><Card className="bg-surface-muted border-none"><CardContent className="p-4 space-y-2 text-center"><h4 className="font-semibold text-text text-sm">Upgrade to Pro</h4><p className="text-xs text-text-muted">Unlock advanced features and higher limits.</p><GradientButton size="sm" className="w-full rounded-md py-1.5">Upgrade</GradientButton></CardContent></Card></div> </aside> );
  const Header = () => ( <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border bg-surface-panel/80 px-6 backdrop-blur-sm"> <h1 className="text-xl font-semibold text-text">{TABS[activeTab].label}</h1> <div className="flex items-center gap-4"> <Tooltip content="Notifications"><Button variant="ghost" size="icon" className="!rounded-full"><Bell className="h-5 w-5" /></Button></Tooltip> <div className="flex items-center gap-2"> <User className="h-8 w-8 rounded-full bg-surface-muted text-text-muted p-1.5" /> <div> <p className="text-sm font-semibold">Guest User</p> <p className="text-xs text-text-muted">Free Plan</p> </div> <Button variant="ghost" size="icon" className="!rounded-full !w-8 !h-8"><ChevronDown className="h-4 w-4" /></Button> </div> </div> </header> );
  return (<div className="min-h-screen font-sans bg-surface-bg"><div className="grid lg:grid-cols-[260px_1fr]"><Sidebar /><div className="flex flex-col"><Header /><main className="flex-1 p-6"><AnimatePresence mode="wait"><motion.div key={activeTab} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} transition={{ duration: 0.25, ease: [0.22, 0.61, 0.36, 1] }}><ActivePanel /></motion.div></AnimatePresence></main></div></div></div>);
}

// --- LANDING PAGE COMPONENTS ---
const LandingHeader = ({ onEnterStudio }) => (
    <header className="sticky top-0 z-40 bg-surface-panel/70 backdrop-blur-lg border-b border-border">
        <div className="container mx-auto max-w-7xl px-4 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-xl font-bold"><BotMessageSquare className="h-7 w-7" style={{ color: 'var(--bv-accent)'}}/><span className="gradient-text">BharatVoice</span></div>
            <div className="hidden md:flex items-center gap-6 text-sm font-medium text-text-muted">
                <a href="#features" className="hover:text-text transition-colors">Features</a>
                <a href="#pricing" className="hover:text-text transition-colors">Pricing</a>
                <a href="#faq" className="hover:text-text transition-colors">FAQ</a>
            </div>
            <div className="flex items-center gap-2">
                <Tooltip content="Toggle Theme"><Button onClick={toggleTheme} variant="ghost" size="icon" className="!rounded-full"><Sun className="h-5 w-5 dark:hidden" /><Moon className="h-5 w-5 hidden dark:block" /></Button></Tooltip>
                <GradientButton onClick={onEnterStudio} className="rounded-lg h-10 px-4 text-sm font-semibold">Open Studio <ArrowRight className="inline ml-1.5 h-4 w-4"/></GradientButton>
            </div>
        </div>
    </header>
);
const HeroSection = ({ onEnterStudio }) => (
    <section className="py-20 sm:py-28 text-center">
        <div className="container mx-auto max-w-4xl px-4">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tighter text-text">Generate Lifelike <span className="gradient-text">Indian Voices</span> with AI</h1>
            <p className="mt-6 max-w-2xl mx-auto text-lg text-text-muted">Create studio-quality voiceovers in seconds. Convert text to speech with a wide range of authentic accents and styles for videos, podcasts, and more.</p>
            <div className="mt-8 flex justify-center gap-4"><GradientButton onClick={onEnterStudio} className="rounded-lg h-12 px-6 text-base font-semibold">Get Started for Free <ArrowRight className="inline ml-2 h-5 w-5"/></GradientButton></div>
            <div className="mt-16 bv-card-hover"><Card className="!bg-surface-panel/60 backdrop-blur-lg"><img src="https://i.imgur.com/8Fk20d7.png" alt="BharatVoice Studio Screenshot" className="rounded-2xl shadow-2xl" /></Card></div>
        </div>
    </section>
);
const FeaturesSection = () => {
    const features = [ { icon: AudioLines, title: 'Text-to-Speech', desc: 'Convert text into natural-sounding speech in various Indian accents.' }, { icon: Film, title: 'Documentary Maker', desc: 'Produce long-form content with consistent narration and tone.' }, { icon: MicVocal, title: 'Voice Cloning', desc: 'Create a digital replica of any voice for personalized projects.' }, { icon: Library, title: 'Extensive Voice Library', desc: 'Choose from a vast collection of high-quality, pre-made voices.' }, { icon: Webhook, title: 'API & Automations', desc: 'Integrate our powerful voice API into your own applications and workflows.' }, { icon: Users, title: 'Multi-Speaker Synthesis', desc: 'Craft dynamic dialogues with multiple speakers in a single audio file.' } ];
    return (<section id="features" className="py-20"><div className="container mx-auto max-w-7xl px-4"><div className="text-center max-w-2xl mx-auto"><h2 className="text-3xl font-bold tracking-tight text-text">Everything you need for perfect audio</h2><p className="mt-4 text-lg text-text-muted">From simple voiceovers to complex audio productions, we've got you covered.</p></div><div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">{features.map(f => (<Card key={f.title} className="p-2 bv-card-hover"><CardHeader><div className="bg-brand-accent/10 text-brand-accent rounded-lg p-3 w-fit"><f.icon className="h-6 w-6" /></div></CardHeader><CardContent className="!pt-0"><h3 className="text-lg font-semibold text-text">{f.title}</h3><p className="mt-2 text-sm text-text-muted">{f.desc}</p></CardContent></Card>))}</div></div></section>);
};
const PricingSection = () => {
    const tiers = [
      { name: 'Starter', price: 'Free', features: ['5,000 characters/month', 'Access to standard voices', 'For personal projects'] },
      { name: 'Pro', price: '₹499', popular: true, features: ['100,000 characters/month', 'Access to premium voices', 'Voice cloning feature', 'Commercial license'] },
      { name: 'Team', price: 'Custom', features: ['Unlimited characters', 'Team collaboration', 'Dedicated support', 'API access'] }
    ];
    return (<section id="pricing" className="py-20 bg-surface-muted dark:bg-black/20"><div className="container mx-auto max-w-7xl px-4"><div className="text-center max-w-2xl mx-auto"><h2 className="text-3xl font-bold tracking-tight text-text">Affordable pricing for everyone</h2><p className="mt-4 text-lg text-text-muted">Choose the plan that's right for you and start creating today.</p></div><div className="mt-16 grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">{tiers.map(t => (<Card key={t.name} className={cn("flex flex-col", t.popular && 'border-brand-accent ring-2 ring-brand-accent')}><CardHeader><div className="flex justify-between items-start"><h3 className="text-xl font-semibold text-text">{t.name}</h3>{t.popular && <div className="text-xs font-bold text-brand-accent bg-brand-accent/10 px-2.5 py-1 rounded-full">POPULAR</div>}</div><p className="mt-2"><span className="text-4xl font-extrabold text-text">{t.price}</span><span className="text-text-muted">{t.name !== 'Free' && '/ mo'}</span></p></CardHeader><CardContent className="flex-1 space-y-4">{t.features.map(feat => (<div key={feat} className="flex items-center gap-3 text-sm"><Check className="h-5 w-5 text-success" /> <span className="text-text-muted">{feat}</span></div>))}</CardContent><div className="p-6 pt-0"><GradientButton className="w-full h-10 rounded-lg text-sm font-semibold">Get Started</GradientButton></div></Card>))}</div></div></section>);
};
const FAQSection = () => {
    const faqs = [ { q: 'What languages and accents are supported?', a: 'We specialize in Indian accents for English (en-IN) and support a wide range of regional languages including Hindi, Tamil, Bengali, and more.' }, { q: 'Can I use the generated audio for commercial purposes?', a: 'Yes, our Pro and Team plans include a commercial license, allowing you to use the audio for any business purpose, including marketing, e-learning, and public broadcasts.' }, { q: 'How does the voice cloning process work?', a: 'You provide a few minutes of high-quality audio of the target voice. Our AI then analyzes the sample to create a digital model that can convert any text to speech in that voice.' }, ];
    return (<section id="faq" className="py-20"><div className="container mx-auto max-w-3xl px-4"><div className="text-center"><h2 className="text-3xl font-bold tracking-tight text-text">Frequently Asked Questions</h2></div><div className="mt-12 space-y-4">{faqs.map((faq, i) => (<details key={i} className="group p-6 rounded-2xl bg-surface-muted dark:bg-black/20" open={i===0}><summary className="flex items-center justify-between cursor-pointer font-semibold text-text list-none"><p>{faq.q}</p><ChevronDown className="h-5 w-5 text-text-muted transition-transform duration-300 ease-bv group-open:rotate-180" /></summary><p className="mt-4 text-text-muted">{faq.a}</p></details>))}</div></div></section>);
};
const LandingFooter = () => (<footer className="border-t border-border py-8"><div className="container mx-auto max-w-7xl px-4 text-center text-sm text-text-muted"><p>&copy; {new Date().getFullYear()} BharatVoice. All rights reserved.</p></div></footer>);

function LandingPage({ onEnterStudio }) {
    return (
      <div className="bg-surface-bg text-text">
        <LandingHeader onEnterStudio={onEnterStudio} />
        <main>
            <HeroSection onEnterStudio={onEnterStudio} />
            <FeaturesSection />
            <PricingSection />
            <FAQSection />
        </main>
        <LandingFooter />
      </div>
    );
}

// --- TOP-LEVEL APP ---
function BharatVoiceWebsite() {
    const [showStudio, setShowStudio] = useState(false);
    return showStudio ? <StudioApp /> : <LandingPage onEnterStudio={() => setShowStudio(true)} />;
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<BharatVoiceWebsite />);
