/**
 * ConversationalInterview
 *
 * Replaces: converseComponent.js + CVI.js + InterviewView.jsx (from previous ZIP)
 *
 * This is a STANDALONE component that:
 *  1. Calls /create/conversations to get the WS URL from the backend.
 *  2. Connects via WebSocket (Gemini Live API message format).
 *  3. Renders the full AI interview UI (orb, camera, chat transcript).
 *  4. On end → calls props.onComplete(transcript) which persists data.
 *
 * No imports from old repo needed here — fully self-contained.
 */

import { useEffect, useState, useRef, useCallback } from 'react'
import { useAxiosAPIcall } from '../../hooks/useCustomHook'   // OLD REPO: src/hooks/useCustomHook.js
import apiConfig           from '../../config/baseUrls'        // OLD REPO: src/config/baseUrls.js
import {
  Video, VideoOff, Mic, MicOff, Clock, CheckCircle, ShieldAlert,
} from 'lucide-react'
import { cn } from '../../lib/utils'

// ── Audio constants ───────────────────────────────────────────
const INPUT_SAMPLE_RATE  = 16000
const OUTPUT_SAMPLE_RATE = 24000
const INTERVIEW_DURATION = 30 * 60   // 30 minutes countdown

const AudioWorkletCode = `
class PCMProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0]?.[0]
    if (input) {
      const int16 = new Int16Array(input.length)
      for (let i = 0; i < input.length; i++) {
        int16[i] = Math.max(-32768, Math.min(32767, Math.round(input[i] * 32767)))
      }
      this.port.postMessage(int16.buffer, [int16.buffer])
    }
    return true
  }
}
registerProcessor('pcm-processor', PCMProcessor)
`

// ─────────────────────────────────────────────────────────────
export default function ConversationalInterview({
  userID, videoToken, name, assessmentId, assessmentResultId,
  useCase, interviewUsecase, onComplete, setHasJoinedInterview,
}) {
  const { apiCallRequestWithoutToken } = useAxiosAPIcall()

  // ── WS URL fetching state ─────────────────────────────────
  const [fetchingUrl,   setFetchingUrl]   = useState(true)
  const [fetchError,    setFetchError]    = useState(false)
  const [wsUrl,         setWsUrl]         = useState(null)

  // ── Interview session state ───────────────────────────────
  const [isActive,      setIsActive]      = useState(false)
  const [isConnecting,  setIsConnecting]  = useState(false)
  const [isSpeaking,    setIsSpeaking]    = useState(false)
  const [isListening,   setIsListening]   = useState(false)
  const [isComplete,    setIsComplete]    = useState(false)
  const [cameraOn,      setCameraOn]      = useState(true)
  const [micOn,         setMicOn]         = useState(true)
  const [mediaError,    setMediaError]    = useState('')
  const [voiceLevel,    setVoiceLevel]    = useState(0)
  const [statusText,    setStatusText]    = useState('Ready to Start')
  const [timerSecs,     setTimerSecs]     = useState(0)
  const [timerActive,   setTimerActive]   = useState(false)
  const [networkQuality, setNetworkQuality] = useState('good')
  const [networkText,   setNetworkText]   = useState('Checking…')
  const [fullscreenReady, setFullscreenReady] = useState(Boolean(document.fullscreenElement))
  const [screenShareOn, setScreenShareOn] = useState(false)
  const [proctoringIssues, setProctoringIssues] = useState([])
  const [messages,      setMessages]      = useState([
    { id: 1, role: 'ai', text: "Welcome! I'm your AI interviewer. Click Start Interview when you're ready.", streaming: false },
  ])

  // ── Refs ──────────────────────────────────────────────────
  const videoRef        = useRef(null)
  const wsRef           = useRef(null)
  const sharedMicRef    = useRef(null)
  const cameraStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const audioCtxRef     = useRef(null)
  const playbackCtxRef  = useRef(null)
  const processorRef    = useRef(null)
  const micAnalyserRef  = useRef(null)
  const micLevelRef     = useRef(null)
  const micMeterRef     = useRef(null)
  const micMeterCtxRef  = useRef(null)
  const mediaInitRef    = useRef(false)
  const recDestRef      = useRef(null)
  const nextPlayRef     = useRef(0)
  const audioEndRef     = useRef(0)
  const audioCheckRef   = useRef(null)
  const videoIntRef     = useRef(null)
  const timerIntRef     = useRef(null)
  const msgCounterRef   = useRef(2)
  const isActiveRef     = useRef(false)
  const cameraOnRef     = useRef(true)
  const micOnRef        = useRef(true)
  const chatRef         = useRef(null)
  const transcriptRef   = useRef([])
  const stopRef         = useRef(null)       // forward-ref for stopInterview

  // Transcript buffer refs
  const aiMsgIdRef      = useRef(null)
  const userMsgIdRef    = useRef(null)
  const aiTextRef       = useRef('')
  const userTextRef     = useRef('')
  const userSpeakRef    = useRef(false)

  useEffect(() => { isActiveRef.current = isActive }, [isActive])
  useEffect(() => { cameraOnRef.current = cameraOn }, [cameraOn])
  useEffect(() => { micOnRef.current = micOn }, [micOn])

  const enableFullscreen = useCallback(async () => {
    try {
      await document.documentElement.requestFullscreen()
      setFullscreenReady(true)
      return true
    } catch (_) {
      setFullscreenReady(Boolean(document.fullscreenElement))
      return false
    }
  }, [])

  const syncVideoPreview = useCallback(async () => {
    const videoEl = videoRef.current
    const cameraStream = cameraStreamRef.current
    if (!videoEl || !cameraStream) return
    if (videoEl.srcObject !== cameraStream) {
      videoEl.srcObject = cameraStream
    }
    try {
      await videoEl.play()
    } catch (_) {}
  }, [])

  const requestScreenShare = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      const track = stream.getVideoTracks?.()[0]
      const displaySurface = track?.getSettings?.().displaySurface
      if (displaySurface && displaySurface !== 'monitor') {
        stream.getTracks().forEach(t => t.stop())
        setScreenShareOn(false)
        return false
      }
      if (track) {
        track.onended = () => setScreenShareOn(false)
      }
      screenStreamRef.current?.getTracks?.().forEach(t => t.stop())
      screenStreamRef.current = stream
      setScreenShareOn(true)
      return true
    } catch (_) {
      setScreenShareOn(false)
      return false
    }
  }, [])

  const getProctoringIssues = useCallback(() => {
    const cameraTrack = cameraStreamRef.current?.getVideoTracks?.()[0]
    const micTrack = sharedMicRef.current?.getAudioTracks?.()[0]
    const screenTrack = screenStreamRef.current?.getVideoTracks?.()[0]
    const issues = []

    const cameraOk = Boolean(cameraTrack && cameraTrack.readyState === 'live' && cameraTrack.enabled)
    const micOk = Boolean(micTrack && micTrack.readyState === 'live' && micTrack.enabled)
    const screenOk = Boolean(screenTrack && screenTrack.readyState === 'live' && screenTrack.enabled)
    const fullscreenOk = Boolean(document.fullscreenElement)

    if (!cameraOk) issues.push('camera')
    if (!micOk) issues.push('microphone')
    if (!screenOk) issues.push('screen')
    if (!fullscreenOk) issues.push('fullscreen')

    return { issues, cameraOk, micOk, screenOk, fullscreenOk }
  }, [])

  const validateProctoring = useCallback(async () => {
    const { issues, cameraOk, micOk, screenOk, fullscreenOk } = getProctoringIssues()
    setCameraOn(cameraOk)
    setMicOn(micOk)
    setScreenShareOn(screenOk)
    setFullscreenReady(fullscreenOk)
    setProctoringIssues(issues)
    if (!cameraOk) {
      setMediaError('Camera preview is unavailable. Please allow camera access.')
    } else {
      setMediaError('')
      await syncVideoPreview()
    }
  }, [getProctoringIssues, syncVideoPreview])

  useEffect(() => {
    const syncFullscreen = () => {
      const isFullscreen = Boolean(document.fullscreenElement)
      setFullscreenReady(isFullscreen)
      validateProctoring()
    }

    syncFullscreen()
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [validateProctoring])

  useEffect(() => {
    if (!document.fullscreenElement && !isComplete) {
      enableFullscreen()
    }
  }, [enableFullscreen, isComplete])

  const stopMicMeter = useCallback(() => {
    if (micMeterRef.current) cancelAnimationFrame(micMeterRef.current)
    micMeterRef.current = null
    micAnalyserRef.current = null
    if (micLevelRef.current) {
      try { micLevelRef.current.disconnect() } catch (_) {}
      micLevelRef.current = null
    }
    const meterCtx = micMeterCtxRef.current
    if (meterCtx && meterCtx.state !== 'closed') {
      meterCtx.close().catch(() => {})
    }
    micMeterCtxRef.current = null
    setVoiceLevel(0)
  }, [])

  // ── Step 1: fetch WS URL from create/conversations ────────
  useEffect(() => {
    if (!assessmentId || !assessmentResultId) {
      setFetchingUrl(false)
      setFetchError(true)
      setStatusText('Missing Session Data')
      return
    }
    let mounted = true

    const fetchUrl = async (retryCount = 0) => {
      setFetchError(false); setFetchingUrl(true)
      try {
        const url = await new Promise((resolve, reject) => {
          apiCallRequestWithoutToken(
            {
              url: `${apiConfig.base_url_candidate_pov}/create/conversations?assessment_result_id=${assessmentResultId}&assessment_id=${assessmentId}&converse=premium&context=${useCase}&user_id=${userID}`,
              method: 'post',
              payloadData: JSON.stringify({ multilingual: ['english'] }),
            },
            (res) => {
              // The backend may return { conversation_url, use_custom_player }
              // In our standalone setup we always use our own WS player,
              // so we just need the conversation_url as the WS endpoint.
              resolve(res.data.conversation_url || res.data.ws_url || res.data.url)
            },
            (err) => reject(err),
          )
        })
        if (mounted) { setWsUrl(url); setFetchingUrl(false) }
      } catch (err) {
        const is504 = err?.status === 504 || err?.response?.status === 504
        if (is504 && retryCount < 3) {
          console.warn('[ConvInterview] 504 — retrying in 5s', retryCount)
          await new Promise(r => setTimeout(r, 5000))
          return fetchUrl(retryCount + 1)
        }
        if (mounted) { setFetchError(true); setFetchingUrl(false) }
      }
    }

    fetchUrl()
    return () => { mounted = false }
  }, [assessmentId, assessmentResultId]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Speed test ────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const t0  = performance.now()
        const res = await fetch(`https://speed.cloudflare.com/__down?measId=${Date.now()}&bytes=500000`, { cache: 'no-store' })
        const buf = await res.arrayBuffer()
        const mbps = (buf.byteLength * 8) / ((performance.now() - t0) / 1000) / 1e6
        const sp = mbps >= 10 ? `${mbps.toFixed(0)} Mbps` : mbps >= 1 ? `${mbps.toFixed(1)} Mbps` : `${(mbps * 1000).toFixed(0)} Kbps`
        if (mbps > 9)      { setNetworkQuality('good'); setNetworkText(`${sp} • Good`) }
        else if (mbps >= 3) { setNetworkQuality('fair'); setNetworkText(`${sp} • Fair`) }
        else               { setNetworkQuality('poor'); setNetworkText(`${sp} • Poor`) }
      } catch { setNetworkText('Online') }
    })()
  }, [])

  // ── Timer ─────────────────────────────────────────────────
  useEffect(() => {
    if (timerActive) {
      timerIntRef.current = setInterval(() => setTimerSecs(s => s + 1), 1000)
    } else {
      clearInterval(timerIntRef.current)
    }
    return () => clearInterval(timerIntRef.current)
  }, [timerActive])

  // ── Auto-scroll chat ──────────────────────────────────────
  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight
  }, [messages])

  const formatTime = (secs) => {
    const rem = Math.max(0, INTERVIEW_DURATION - secs)
    return `${Math.floor(rem / 60).toString().padStart(2, '0')}:${(rem % 60).toString().padStart(2, '0')}`
  }

  // ── Message helpers ───────────────────────────────────────
  const addMsg = useCallback((role, text) => {
    const id = msgCounterRef.current++
    transcriptRef.current.push({ role: role === 'ai' ? 'assistant' : 'user', content: text })
    setMessages(prev => [...prev, { id, role, text, streaming: false }])
    return id
  }, [])

  const upsertMsg = useCallback((id, role, text) => {
    if (!id) {
      const nid = msgCounterRef.current++
      setMessages(prev => [...prev, { id: nid, role, text, streaming: true }])
      return nid
    }
    setMessages(prev => prev.map(m => m.id === id ? { ...m, text, streaming: true } : m))
    return id
  }, [])

  const finalizeMsg = useCallback((id, text) => {
    if (!id) return
    if (text) transcriptRef.current.push({ role: 'assistant', content: text })
    setMessages(prev => prev.map(m => m.id === id ? { ...m, streaming: false } : m))
  }, [])

  // ── Audio playback ────────────────────────────────────────
  const playAudio = useCallback((base64) => {
    const pc = playbackCtxRef.current
    if (!pc) return
    try {
      const bytes   = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
      const pcm     = new Int16Array(bytes.buffer)
      const float32 = Float32Array.from(pcm, v => v / 32768)
      const buf     = pc.createBuffer(1, float32.length, OUTPUT_SAMPLE_RATE)
      buf.getChannelData(0).set(float32)
      if (nextPlayRef.current < pc.currentTime) nextPlayRef.current = pc.currentTime
      const src = pc.createBufferSource()
      src.buffer = buf
      src.connect(pc.destination)
      if (recDestRef.current) src.connect(recDestRef.current)
      src.start(nextPlayRef.current)
      audioEndRef.current  = nextPlayRef.current + buf.duration
      nextPlayRef.current += buf.duration
      if (!audioCheckRef.current) {
        audioCheckRef.current = setInterval(() => {
          if (pc && pc.currentTime >= audioEndRef.current) {
            clearInterval(audioCheckRef.current); audioCheckRef.current = null
            setIsSpeaking(false); setIsListening(true)
          }
        }, 100)
      }
    } catch (e) { console.error('playAudio error', e) }
  }, [])

  // ── WS message handler (Gemini Live format) ───────────────
  const handleMsg = useCallback((raw) => {
    let msg; try { msg = JSON.parse(raw) } catch { return }

    // AI audio chunks
    if (msg.serverContent?.modelTurn?.parts?.some(p => p.inlineData?.data)) {
      if (userSpeakRef.current) {
        const p = userTextRef.current.trim()
        if (p && !p.includes('[SYSTEM]')) {
          if (userMsgIdRef.current) { transcriptRef.current.push({ role: 'user', content: p }); setMessages(prev => prev.map(m => m.id === userMsgIdRef.current ? { ...m, streaming: false } : m)) }
          else addMsg('user', p)
        }
        userMsgIdRef.current = null; userTextRef.current = ''; userSpeakRef.current = false
      }
      setIsSpeaking(true); setIsListening(false)
      msg.serverContent.modelTurn.parts.forEach(p => { if (p.inlineData?.data) playAudio(p.inlineData.data) })
    }

    // AI transcript stream
    if (msg.serverContent?.outputTranscription?.text) {
      aiTextRef.current += msg.serverContent.outputTranscription.text
      aiMsgIdRef.current = upsertMsg(aiMsgIdRef.current, 'ai', aiTextRef.current)
    }

    // AI turn complete
    if (msg.serverContent?.generationComplete) {
      const t = aiTextRef.current.trim()
      if (t) {
        if (aiMsgIdRef.current) finalizeMsg(aiMsgIdRef.current, t)
        else addMsg('ai', t)
      }
      aiTextRef.current = ''; aiMsgIdRef.current = null
    }

    // User transcript stream
    if (msg.serverContent?.inputTranscription) {
      const chunk   = msg.serverContent.inputTranscription.text || ''
      const isFinal = msg.serverContent.inputTranscription.isFinal
      if (chunk.includes('[SYSTEM]')) { if (isFinal) { userTextRef.current = ''; userMsgIdRef.current = null; userSpeakRef.current = false }; return }
      if (!userSpeakRef.current) { userSpeakRef.current = true; userTextRef.current = ''; userMsgIdRef.current = null }
      if (!userTextRef.current) userTextRef.current = chunk
      else if (!chunk.startsWith(userTextRef.current)) userTextRef.current = (userTextRef.current + ' ' + chunk).trim()
      else userTextRef.current = chunk
      userMsgIdRef.current = upsertMsg(userMsgIdRef.current, 'user', userTextRef.current)
      if (isFinal) {
        const t = userTextRef.current.trim()
        if (t.length) { transcriptRef.current.push({ role: 'user', content: t }); setMessages(prev => prev.map(m => m.id === userMsgIdRef.current ? { ...m, streaming: false } : m)) }
        else setMessages(prev => prev.filter(m => m.id !== userMsgIdRef.current))
        userMsgIdRef.current = null; userTextRef.current = ''; userSpeakRef.current = false
      }
    }

    // Session end signal
    if (msg.type === 'interview_complete' || msg.type === 'session_end' || msg.goAway) {
      stopRef.current?.('complete')
    }
  }, [addMsg, upsertMsg, finalizeMsg, playAudio])

  // ── Stop interview ────────────────────────────────────────
  const stopInterview = useCallback((reason = 'manual') => {
    clearInterval(videoIntRef.current);  videoIntRef.current = null
    clearInterval(timerIntRef.current)
    clearInterval(audioCheckRef.current); audioCheckRef.current = null
    stopMicMeter()
    const ws = wsRef.current
    if (ws?.readyState === WebSocket.OPEN) ws.close(1000, 'ended')
    wsRef.current = null
    try { sharedMicRef.current?.getTracks().forEach(t => t.stop()) } catch (_) {}
    try { screenStreamRef.current?.getTracks().forEach(t => t.stop()) } catch (_) {}
    try { processorRef.current?.disconnect() } catch (_) {}
    processorRef.current = null
    const ac = audioCtxRef.current; audioCtxRef.current = null; if (ac?.state !== 'closed') ac?.close().catch(() => {})
    const pc = playbackCtxRef.current; playbackCtxRef.current = null; recDestRef.current = null; if (pc?.state !== 'closed') pc?.close().catch(() => {})
    sharedMicRef.current = null
    cameraStreamRef.current = null
    screenStreamRef.current = null
    mediaInitRef.current = false
    nextPlayRef.current = 0
    setIsActive(false); isActiveRef.current = false
    setTimerActive(false); setStatusText('Interview Ended')
    setIsSpeaking(false); setIsListening(false)
    if (reason === 'complete' || reason === 'timeout') {
      setIsComplete(true)
      setHasJoinedInterview?.(true)
      onComplete?.(transcriptRef.current)
    }
  }, [onComplete, setHasJoinedInterview, stopMicMeter])

  useEffect(() => { stopRef.current = stopInterview }, [stopInterview])

  useEffect(() => () => {
    clearInterval(videoIntRef.current)
    clearInterval(timerIntRef.current)
    clearInterval(audioCheckRef.current)
    stopMicMeter()
    try { sharedMicRef.current?.getTracks().forEach(t => t.stop()) } catch (_) {}
    try { screenStreamRef.current?.getTracks().forEach(t => t.stop()) } catch (_) {}
    try { processorRef.current?.disconnect() } catch (_) {}
    if (audioCtxRef.current?.state !== 'closed') audioCtxRef.current?.close().catch(() => {})
    if (playbackCtxRef.current?.state !== 'closed') playbackCtxRef.current?.close().catch(() => {})
  }, [stopMicMeter])

  // ── Camera ────────────────────────────────────────────────
  const startMicMeter = useCallback((stream) => {
    if (!stream) return
    stopMicMeter()
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    try {
      const ctx = new AudioContextClass()
      micMeterCtxRef.current = ctx
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.85
      source.connect(analyser)
      micLevelRef.current = source
      micAnalyserRef.current = analyser
      const data = new Uint8Array(analyser.frequencyBinCount)

      const tick = () => {
        const activeTrack = stream.getAudioTracks?.()[0]
        if (!activeTrack || !activeTrack.enabled) {
          setVoiceLevel(0)
        } else {
          analyser.getByteFrequencyData(data)
          const avg = data.reduce((sum, value) => sum + value, 0) / Math.max(1, data.length)
          setVoiceLevel(Math.min(100, Math.round((avg / 255) * 100)))
        }
        micMeterRef.current = requestAnimationFrame(tick)
      }

      tick()
    } catch (e) {
      console.warn('mic meter error', e)
    }
  }, [stopMicMeter])

  const initializeMedia = useCallback(async () => {
    try {
      if (mediaInitRef.current && sharedMicRef.current) return sharedMicRef.current
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: {
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
        },
      })

      sharedMicRef.current = stream
      cameraStreamRef.current = stream
      mediaInitRef.current = true
      if (videoRef.current) videoRef.current.muted = true
      await syncVideoPreview()
      setCameraOn(stream.getVideoTracks?.()[0]?.enabled !== false)
      setMicOn(stream.getAudioTracks?.()[0]?.enabled !== false)
      setMediaError('')
      if (!isActiveRef.current) setStatusText('Ready to Start')
      startMicMeter(stream)
      validateProctoring()
      return stream
    } catch (e) {
      console.warn('media init error', e)
      setMediaError('Please allow camera and microphone access to continue.')
      setStatusText('Permissions Required')
      validateProctoring()
      throw e
    }
  }, [startMicMeter, syncVideoPreview, validateProctoring])

  const toggleCamera = useCallback(() => {
    cameraStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = !t.enabled })
    setTimeout(() => { validateProctoring() }, 0)
  }, [validateProctoring])

  const toggleMic = useCallback(() => {
    sharedMicRef.current?.getAudioTracks().forEach(t => { t.enabled = !t.enabled })
    setTimeout(() => { validateProctoring() }, 0)
  }, [validateProctoring])

  useEffect(() => {
    initializeMedia().catch(() => {})
  }, [initializeMedia])

  useEffect(() => {
    syncVideoPreview()
  }, [syncVideoPreview, cameraOn, isActive])

  useEffect(() => {
    requestScreenShare().then(() => validateProctoring())
  }, [requestScreenShare, validateProctoring])

  useEffect(() => {
    const timer = setInterval(() => { validateProctoring() }, 700)
    return () => clearInterval(timer)
  }, [validateProctoring])

  // ── Video → Gemini 1fps ───────────────────────────────────
  const startVideoStream = useCallback(() => {
    const video = videoRef.current; if (!video) return
    const canvas = document.createElement('canvas')
    const ctx    = canvas.getContext('2d')
    videoIntRef.current = setInterval(() => {
      const ws = wsRef.current
      if (!ws || ws.readyState !== WebSocket.OPEN || !cameraOnRef.current || !video.videoWidth) return
      canvas.width = 480; canvas.height = 270
      try {
        ctx.drawImage(video, 0, 0, 480, 270)
        const b64 = canvas.toDataURL('image/jpeg', 0.6).split(',')[1]
        ws.send(JSON.stringify({ realtimeInput: { mediaChunks: [{ mimeType: 'image/jpeg', data: b64 }] } }))
      } catch (_) {}
    }, 1000)
  }, [])

  // ── Start interview ───────────────────────────────────────
  const startInterview = useCallback(async () => {
    if (isActiveRef.current || isConnecting || !wsUrl) return
    await initializeMedia().catch(() => {})
    if (!screenStreamRef.current?.getVideoTracks?.()[0]) {
      await requestScreenShare()
    }
    if (!document.fullscreenElement) {
      await enableFullscreen()
    }
    await validateProctoring()
    const currentIssues = getProctoringIssues().issues
    if (currentIssues.length > 0) {
      setStatusText('Complete all security checks to continue')
      return
    }

    setIsConnecting(true); setStatusText('Connecting…')
    try {
      const mediaStream = await initializeMedia()
      const micStream = sharedMicRef.current || mediaStream

      const pc = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: OUTPUT_SAMPLE_RATE })
      playbackCtxRef.current = pc; nextPlayRef.current = pc.currentTime
      recDestRef.current = pc.createMediaStreamDestination()
      try { pc.createMediaStreamSource(micStream).connect(recDestRef.current) } catch (_) {}

      const ac = new AudioContext({ sampleRate: INPUT_SAMPLE_RATE })
      audioCtxRef.current = ac
      const blobUrl = URL.createObjectURL(new Blob([AudioWorkletCode], { type: 'application/javascript' }))
      await ac.audioWorklet.addModule(blobUrl); URL.revokeObjectURL(blobUrl)

      const src = ac.createMediaStreamSource(micStream)
      const hpf = ac.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 80; hpf.Q.value = 0.5
      src.connect(hpf)
      const proc = new AudioWorkletNode(ac, 'pcm-processor')
      processorRef.current = proc; hpf.connect(proc)

      proc.port.onmessage = (e) => {
        const ws = wsRef.current
        if (!ws || ws.readyState !== WebSocket.OPEN || !micOnRef.current) return
        if (pc && pc.currentTime < (audioEndRef.current || 0)) return  // block mic while AI plays
        const bytes = new Uint8Array(e.data); let bin = ''
        for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i])
        ws.send(JSON.stringify({ realtimeInput: { mediaChunks: [{ mimeType: `audio/pcm;rate=${ac.sampleRate}`, data: btoa(bin) }] } }))
      }

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws
      ws.onopen = () => {
        setIsConnecting(false); setIsActive(true); isActiveRef.current = true
        setStatusText('Connected'); setTimerActive(true); setIsListening(true)
        setHasJoinedInterview?.(true)
        startVideoStream()
      }
      ws.onmessage = (ev) => { if (ev.data instanceof Blob) ev.data.text().then(handleMsg); else handleMsg(ev.data) }
      ws.onerror   = () => setStatusText('Connection Error')
      ws.onclose   = (e) => { setStatusText('Interview Ended'); setIsActive(false); isActiveRef.current = false }
    } catch (e) {
      console.error('startInterview error', e)
      setIsConnecting(false); setStatusText('Error — check permissions'); setIsActive(false)
    }
  }, [isConnecting, wsUrl, initializeMedia, requestScreenShare, enableFullscreen, validateProctoring, getProctoringIssues, startVideoStream, handleMsg, setHasJoinedInterview])

  // ── Timer state helpers ───────────────────────────────────
  const timerWarning  = timerSecs >= INTERVIEW_DURATION - 300 && timerSecs < INTERVIEW_DURATION - 60
  const timerCritical = timerSecs >= INTERVIEW_DURATION - 60

  // ─────────────────────────────────────────────────────────────
  // RENDER: Loading WS URL
  // ─────────────────────────────────────────────────────────────
  if (fetchingUrl) {
    return (
      <div className="fullscreen-spinner">
        <div className="flex flex-col items-center gap-3">
          <div className="spinner" />
          <p className="text-sm text-slate-500 font-medium">Initializing your interview session…</p>
        </div>
      </div>
    )
  }

  if (fetchError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white rounded-2xl shadow-xl p-10 max-w-sm text-center border border-slate-100">
          <div className="text-5xl mb-4">⚠️</div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Failed to start interview</h2>
          <p className="text-slate-500 text-sm mb-6">There was a problem connecting to the interview server. Please try again.</p>
          <button
            onClick={() => { setFetchError(false); setFetchingUrl(true); window.location.reload() }}
            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-700 transition-all"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  // ─────────────────────────────────────────────────────────────
  // RENDER: Main interview UI
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="relative w-full h-screen overflow-hidden font-sans bg-[#f8fafc]">
      {/* Background gradients */}
      <div className="fixed inset-0 pointer-events-none z-0" style={{
        background: `
          radial-gradient(ellipse 800px 600px at 0% 0%, rgba(96,165,250,0.12) 0%, transparent 60%),
          radial-gradient(ellipse 600px 500px at 100% 100%, rgba(43,122,246,0.10) 0%, transparent 60%)
        `
      }} />

      {/* Accent stripe */}
      <div className="fixed left-0 top-0 w-1 h-screen z-20 rounded-r-sm"
        style={{ background: 'linear-gradient(180deg, #60A5FA, #2B7AF6, #93C5FD)' }} />

      {/* Completion overlay */}
      {isComplete && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-100/90 backdrop-blur-xl">
          <div className="bg-white/90 backdrop-blur-2xl border border-white/80 rounded-2xl shadow-2xl text-center max-w-lg w-[90%] px-12 py-14">
            <div className="w-20 h-20 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_12px_24px_rgba(43,122,246,0.3)] border-4 border-white">
              <CheckCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight mb-4">Interview Submitted</h2>
            <p className="text-slate-600 leading-relaxed">Thank you for your time! Your responses have been saved successfully.</p>
          </div>
        </div>
      )}

      {proctoringIssues.length > 0 && !isComplete && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-950/55 backdrop-blur-md px-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-xl bg-red-50 p-2 text-red-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Security Checks Required</h2>
                <p className="mt-1 text-sm text-slate-600">
                  To continue, keep all 4 active: camera, microphone, entire screen share, and fullscreen.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <ProctorStatusItem ok={!proctoringIssues.includes('camera')} label="Camera" />
              <ProctorStatusItem ok={!proctoringIssues.includes('microphone')} label="Microphone" />
              <ProctorStatusItem ok={!proctoringIssues.includes('screen')} label="Entire Screen Share" />
              <ProctorStatusItem ok={!proctoringIssues.includes('fullscreen')} label="Fullscreen" />
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Mic Activity</div>
              <div className="mt-2 flex items-end gap-1 h-8">
                {[18, 32, 46, 58, 70, 82].map((threshold, idx) => (
                  <span
                    key={threshold}
                    className={cn('w-2 rounded-full transition-all', voiceLevel >= threshold ? 'bg-emerald-500' : 'bg-slate-300')}
                    style={{ height: `${10 + idx * 3}px` }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {proctoringIssues.includes('camera') && (
                <button
                  onClick={async () => {
                    const videoTrack = cameraStreamRef.current?.getVideoTracks?.()[0]
                    if (videoTrack && videoTrack.readyState === 'live') {
                      videoTrack.enabled = true
                      await syncVideoPreview()
                    } else {
                      await initializeMedia().catch(() => {})
                    }
                    await validateProctoring()
                  }}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Enable Camera
                </button>
              )}
              {proctoringIssues.includes('microphone') && (
                <button
                  onClick={async () => {
                    const audioTrack = sharedMicRef.current?.getAudioTracks?.()[0]
                    if (audioTrack && audioTrack.readyState === 'live') {
                      audioTrack.enabled = true
                    } else {
                      await initializeMedia().catch(() => {})
                    }
                    await validateProctoring()
                  }}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Enable Microphone
                </button>
              )}
              {proctoringIssues.includes('screen') && (
                <button
                  onClick={async () => {
                    await requestScreenShare()
                    await validateProctoring()
                  }}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Share Entire Screen
                </button>
              )}
              {proctoringIssues.includes('fullscreen') && (
                <button
                  onClick={async () => {
                    await enableFullscreen()
                    await validateProctoring()
                  }}
                  className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Enable Fullscreen
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main layout */}
      <div className={cn(
        'relative z-10 w-full h-screen grid grid-rows-[auto_1fr_auto] gap-3 p-3.5 md:p-4 md:pl-5',
        proctoringIssues.length > 0 && !isComplete && 'blur-sm pointer-events-none select-none'
      )}>

        {/* ── HEADER ── */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[9px] bg-blue-600 flex items-center justify-center text-base shadow-sm">🎙️</div>
            <div>
              <h1 className="text-lg md:text-xl font-bold text-slate-900 tracking-[-0.3px]">AI Live Interview</h1>
              <div className="text-[10px] text-slate-400 font-medium mt-0.5">
                {name ? <><span className="opacity-60">Candidate: </span>{name}</> : 'Powered by Edmyst AI'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {timerActive && (
              <div className={cn(
                'flex items-center gap-1.5 px-2.5 py-1.5 bg-white border rounded-lg text-xs font-semibold font-mono shadow-sm',
                timerCritical ? 'border-red-400 text-red-500 animate-[blink_1s_infinite]'
                  : timerWarning ? 'border-yellow-400 text-yellow-600' : 'border-slate-200 text-slate-700'
              )}>
                <Clock className="w-3 h-3" />{formatTime(timerSecs)}
              </div>
            )}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-medium shadow-sm">
              <div className={cn('network-bars', networkQuality)}>
                {[0,1,2,3].map(i => <div key={i} className="network-bar" />)}
              </div>
              <span className="text-slate-600">{networkText}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-medium shadow-sm">
              <div className={cn('w-1.5 h-1.5 rounded-full transition-all', isActive ? 'bg-green-500 shadow-[0_0_8px_rgba(16,185,129,0.6)] animate-[pulseGlow_2s_infinite]' : 'bg-slate-400')} />
              <span className="text-slate-700">{statusText}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-semibold shadow-sm">
              <StatusDot ok={cameraOn}>Cam</StatusDot>
              <StatusDot ok={micOn}>Mic</StatusDot>
              <StatusDot ok={screenShareOn}>Screen</StatusDot>
              <StatusDot ok={fullscreenReady}>Full</StatusDot>
            </div>
          </div>
        </header>

        {/* ── MAIN ── */}
        <div className="flex gap-3 overflow-hidden min-h-0">

          {/* Left column: camera + orb */}
          <div className="flex flex-col gap-3 flex-1 min-w-0">

            {/* Camera */}
            <div className="flex-1 bg-white border border-slate-200/80 rounded-xl p-4 flex flex-col shadow-sm min-h-0">
              <PanelLabel>Your Camera</PanelLabel>
              <div className="flex-1 rounded-[10px] overflow-hidden bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200/50 relative min-h-0">
                <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
                {!mediaError && (
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-1 bg-white/95 border border-slate-200 rounded-md text-[10px] font-semibold text-slate-600 shadow-sm">
                    <div className={cn('h-1.5 w-1.5 rounded-full', micOn ? 'bg-emerald-500' : 'bg-slate-300')} />
                    <span>{micOn ? 'Mic On' : 'Mic Off'}</span>
                    <div className="flex items-end gap-[2px] h-3 ml-1">
                      {[18, 34, 50, 66].map((threshold, index) => (
                        <span
                          key={threshold}
                          className={cn(
                            'w-1 rounded-full transition-all duration-150',
                            voiceLevel >= threshold && micOn ? 'bg-emerald-500' : 'bg-slate-200',
                          )}
                          style={{ height: `${6 + index * 2}px` }}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {isListening && isActive && (
                  <div className="absolute top-2 right-2 flex items-center gap-1.5 px-2 py-1 bg-white/95 border border-green-200 rounded-md text-[10px] font-semibold text-green-600 shadow-sm">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-[pulseGlow_1.5s_infinite]" /> Listening
                  </div>
                )}
                {mediaError && (
                  <div className="absolute inset-x-3 top-3 rounded-lg border border-red-200 bg-white/95 px-3 py-2 text-[11px] font-medium text-red-600 shadow-sm">
                    {mediaError}
                  </div>
                )}
                <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-2">
                  <VidBtn onClick={toggleCamera} active={!cameraOn}>{cameraOn ? <Video size={16} /> : <VideoOff size={16} />}</VidBtn>
                  <VidBtn onClick={toggleMic}    active={!micOn}>{micOn ? <Mic size={16} /> : <MicOff size={16} />}</VidBtn>
                </div>
              </div>
            </div>

            {/* AI Orb */}
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex flex-col items-center shadow-sm">
              <PanelLabel center>AI Interviewer</PanelLabel>
              <div className="relative w-[136px] h-[136px] mx-auto my-1.5">
                <div className="ring ring-1" /><div className="ring ring-2" /><div className="ring ring-3" />
                <div className={cn('ai-orb', isSpeaking && 'speaking')} />
              </div>
              <div className="text-[10px] text-slate-400 mt-1.5 font-medium text-center">
                {isSpeaking ? <>Speaking<Dots /></> : isListening && isActive ? <>Listening<Dots /></> : isActive ? <>Thinking<Dots /></> : 'Waiting…'}
              </div>
              <div className={cn('flex gap-1 h-6 items-end mt-2 transition-opacity', isSpeaking ? 'opacity-100' : 'opacity-0')}>
                {[0, 0.15, 0.3, 0.45, 0.6].map((d, i) => <div key={i} className="waveform-bar" style={{ animationDelay: `${d}s` }} />)}
              </div>
              {isListening && isActive && (
                <div className="mt-2 px-3 py-1.5 bg-green-50 border border-green-200/60 rounded-lg text-[11px] text-green-600 flex items-center gap-1.5 font-semibold">
                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-[pulseGlow_1.5s_infinite]" /> Listening to you…
                </div>
              )}
            </div>
          </div>

          {/* Chat panel */}
          <div className="flex-1 bg-white border border-slate-200/80 rounded-xl p-4 flex flex-col shadow-sm min-h-0 overflow-hidden">
            <PanelLabel>Conversation</PanelLabel>
            <div ref={chatRef} className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1 min-h-0">
              {messages.map(msg => (
                <div key={msg.id} className={cn(
                  'px-3 py-2.5 rounded-lg text-sm leading-relaxed max-w-[92%] animate-[fadeInMsg_0.3s_ease-out]',
                  msg.role === 'ai'
                    ? 'bg-blue-50 border-l-[3px] border-blue-300 self-start rounded-tl-sm text-slate-700'
                    : 'bg-yellow-50 border-l-[3px] border-yellow-400 self-end rounded-tl-sm text-slate-700'
                )}>
                  <div className="text-[10px] font-semibold opacity-50 mb-1 uppercase tracking-[0.8px]">
                    {msg.role === 'ai' ? 'AI Interviewer' : 'You'}
                  </div>
                  {msg.text}
                  {msg.streaming && <span className="inline-block w-0.5 h-3.5 bg-slate-400 rounded-sm ml-1 animate-pulse align-middle" />}
                </div>
              ))}
            </div>

            {/* Buttons */}
            <div className="flex gap-2 pt-2.5 mt-2 border-t border-slate-100">
              <button
                onClick={startInterview}
                disabled={isActive || isConnecting || !wsUrl || proctoringIssues.length > 0}
                className={cn(
                  'flex-1 py-2.5 px-3.5 rounded-[10px] text-sm font-semibold transition-all',
                  isActive || isConnecting || proctoringIssues.length > 0
                    ? 'bg-blue-400 text-white cursor-not-allowed'
                    : 'bg-blue-600 text-white shadow-[0_2px_12px_rgba(37,99,235,0.25)] hover:bg-blue-700 hover:-translate-y-px hover:shadow-[0_6px_20px_rgba(37,99,235,0.35)] active:translate-y-0'
                )}
              >
                {isConnecting ? '⏳ Connecting…' : isActive ? '✅ Interview Live' : 'Start Interview'}
              </button>
              <button
                onClick={() => stopInterview('manual')}
                disabled={!isActive}
                className={cn(
                  'flex-1 py-2.5 px-3.5 rounded-[10px] text-sm font-semibold border transition-all',
                  !isActive ? 'opacity-30 cursor-not-allowed bg-red-50 text-red-400 border-red-200/50'
                    : 'bg-red-50 text-red-500 border-red-200/60 hover:bg-red-100 active:scale-[0.98]'
                )}
              >
                End Interview
              </button>
            </div>
          </div>
        </div>

        {/* ── FOOTER ── */}
        <footer className="flex justify-center gap-5 py-1.5 border-t border-slate-100/80 flex-wrap">
          {['End-to-end encrypted', 'AI-powered assessment', 'Recorded session'].map((item, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium">
              <div className="w-1 h-1 rounded-full bg-blue-300 opacity-70" />{item}
            </div>
          ))}
        </footer>
      </div>
    </div>
  )
}

// ── Tiny sub-components ───────────────────────────────────────

function PanelLabel({ children, center = false }) {
  return (
    <div className={cn('flex items-center gap-1.5 text-[9px] uppercase tracking-[1.8px] text-slate-400 font-semibold mb-2.5', center && 'justify-center')}>
      <span className="w-1.5 h-1.5 rounded-full bg-blue-300 inline-block" />{children}
    </div>
  )
}

function VidBtn({ children, onClick, active }) {
  return (
    <button onClick={onClick} className={cn(
      'w-[38px] h-[38px] rounded-[10px] border flex items-center justify-center transition-all cursor-pointer shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
      active ? 'bg-red-50 text-red-500 border-red-200/60'
        : 'bg-white/95 text-blue-600 border-black/[0.07] hover:bg-white hover:shadow-[0_4px_14px_rgba(37,99,235,0.15)] hover:-translate-y-px'
    )}>{children}</button>
  )
}

function Dots() {
  return (
    <span className="inline-flex gap-0.5 ml-1">
      {[0, 0.2, 0.4].map((d, i) => (
        <span key={i} className="inline-block w-1 h-1 rounded-full bg-slate-400 animate-[pulseGlow_1.2s_ease-in-out_infinite]" style={{ animationDelay: `${d}s` }} />
      ))}
    </span>
  )
}

function ProctorStatusItem({ ok, label }) {
  return (
    <div className={cn(
      'rounded-lg border px-3 py-2 text-sm font-semibold',
      ok ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'
    )}>
      {ok ? 'On' : 'Off'} - {label}
    </div>
  )
}

function StatusDot({ ok, children }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-md border px-1.5 py-1',
      ok ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'
    )}>
      <span className={cn('h-1.5 w-1.5 rounded-full', ok ? 'bg-emerald-500' : 'bg-red-500')} />
      {children}
    </span>
  )
}
