/**
 * StepInstructionPage — shows candidate info form + consent + instructions.
 * On submit → navigates to /stepAssessment/:user_id/:video_token.
 *
 * ─────────────────────────────────────────────────────────────
 * FILES TO COPY FROM OLD REPO → NEW REPO  (same relative path)
 * ─────────────────────────────────────────────────────────────
 * src/hooks/useCustomHook.js              (useAxiosAPIcall, BandwidthDetector)
 * src/hooks/GlobalContext.js              (GlobalState)
 * src/hooks/useDeviceInfo.js              (useDeviceInfo)
 * src/config/baseUrls.js                  (apiConfig)
 * src/components/errorhandling.js         (handleApiError)
 * src/components/SurveyJs/ep.js           (EP — premium proctoring launcher)
 * src/components/SurveyJs/SurveyJsConstant/englishInstruction.json
 * src/components/SurveyJs/SurveyJsConstant/arabicInstructions.json
 * src/components/SurveyJs/SurveyJsConstant/germanInstruction.json
 * src/components/SurveyJs/SurveyJsConstant/italicInstructions.json
 * src/components/SurveyJs/SurveyJsConstant/hindiInstructions.json
 * src/components/SurveyJs/SurveyJsConstant/kannadaInstructions.json
 *   → All JSON files go to:  src/assets/instructions/<filename>.json
 *     and are imported below with updated paths.
 *
 * OPTIONAL image assets (background images used on desktop/mobile):
 * src/assets/Images/computer_background_img.png   → src/assets/images/
 * src/assets/Images/computer_background_img2.png  → src/assets/images/
 * src/assets/Images/computer_background_mobile.png→ src/assets/images/
 * src/assets/Images/login_finish_desktop.png      → src/assets/images/
 * src/assets/Images/Reciept_logo.gif              → src/assets/images/
 * src/assets/UserIcon.png                         → src/assets/images/
 * src/assets/EmailIcon.png                        → src/assets/images/
 * src/assets/BuildingIcon.png                     → src/assets/images/
 * src/assets/BriefcaseIcon.png                    → src/assets/images/
 * src/assets/CalendarIcon.png                     → src/assets/images/
 * ─────────────────────────────────────────────────────────────
 */

import React, {
  useEffect, useState, useRef, useCallback, Suspense, lazy,
} from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import {
  Camera, Check, Clock3, Headphones, Maximize, Mic, Monitor, Shield, Sparkles, TriangleAlert, Volume2,
} from 'lucide-react'

// ── Old-repo imports (copy files to same relative path) ───────
import { GlobalState }          from '../../hooks/GlobalContext'
import { useAxiosAPIcall, BandwidthDetector } from '../../hooks/useCustomHook'
import { handleApiError }       from '../../components/errorhandling'
import { useDeviceInfo }        from '../../hooks/useDeviceInfo'
import apiConfig                from '../../config/baseUrls'
// import { EP }                   from './ep.js'

// ── Instruction JSON files — copy from old repo and put at: ───
// src/assets/instructions/
import englishInstructions  from '../../assets/instructions/englishInstruction.json'
import arabicInstructions   from '../../assets/instructions/arabicInstruction.json'
import germanInstructions   from '../../assets/instructions/germanInstruction.json'
import italicInstructions   from '../../assets/instructions/italicInstructions.json'
import hindiInstructions    from '../../assets/instructions/hindiInstructions.json'
import kannadaInstruction   from '../../assets/instructions/kannadaInstructions.json'

// ── Image assets — copy from old repo to src/assets/images/ ───
import ComputerBackground         from '../../assets/images/computer_background_img.png'
import ComputerBackground2        from '../../assets/images/computer_background_img2.png'
import ComputerBackgroundMobile   from '../../assets/images/computer_background_mobile.png'
import ComputerBackgroundDesktop  from '../../assets/images/login_finish_desktop.png'
import ReceiptLogo                from '../../assets/images/Reciept_logo.gif'
import UserIcon                   from '../../assets/images/UserIcon.png'
import EmailIcon                  from '../../assets/images/EmailIcon.png'
import BuildingIcon               from '../../assets/images/BuildingIcon.png'
import BriefcaseIcon              from '../../assets/images/BriefcaseIcon.png'
import CalendarIcon               from '../../assets/images/CalendarIcon.png'
// ─────────────────────────────────────────────────────────────

const GOVERNMENT_ID_ALLOWED_MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf',
]

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const DEFAULT_INTRO_INSTRUCTIONS = [
  'Complete the assessment in one session. Progress will not be saved if you exit or refresh.',
  'Choose a quiet, well-lit space. Ensure your face is clearly visible and minimize background noise.',
  'Use a reliable internet connection. Do not switch networks or open new tabs during the interview.',
  'If interrupted or terminated, you cannot resume or restart the assessment.',
  'Do not refresh, go back, or close the tab. This may erase your responses.',
  'Use a laptop or desktop with a working webcam and microphone. Keep your device charged or plugged in.',
  'Close unnecessary apps and browser tabs for best performance.',
  'For questions or technical issues, contact support@edmyst.com.',
  'By proceeding, you consent to being recorded for assessment and verification. Your responses may be reviewed by human and AI assessors.',
]

// ─────────────────────────────────────────────────────────────
// Proctoring options (unchanged from original)
// ─────────────────────────────────────────────────────────────
const PROCTORING_OPTIONS = {
  trackingOptions: {
    audio: true, numHumans: true, tabSwitch: true, photosAtRandom: true,
    detectMultipleScreens: true, forceFullScreen: true, testTakerPhoto: true,
    recordSession: true, captureSwitchedTab: true, testDuration: 180,
    informUser: { testTaker: true },
  },
  showHowToVideo: false,
  testContainerId: 'test-ctr',
}

// ─────────────────────────────────────────────────────────────
// Enterprise language config (unchanged from original)
// ─────────────────────────────────────────────────────────────
const ENTERPRISE_LANG_CONFIG = {
  '7d3e5caa-f164-44e6-a22c-55e483717a08': { showDropdown: false, defaultLanguage: 'english', options: [] },
  'ae635f4a-a078-4f00-85e1-82f21a95de45': {
    showDropdown: true, defaultLanguage: 'english',
    options: [
      { label: 'English', value: 'english' }, { label: 'Hindi', value: 'hindi' },
      { label: 'French', value: 'french' },   { label: 'German', value: 'german' },
    ],
  },
  'fc0b6eaa-0ba9-4694-94f5-0993558b78f9': { showDropdown: false, defaultLanguage: 'hindi', options: [] },
  '4cba268d-b2be-4147-915e-8a757a2db5d6': { showDropdown: false, defaultLanguage: 'english', options: [] },
}

// ─────────────────────────────────────────────────────────────
const StepInstructionPage = () => {
  const { apiCallRequestWithoutToken } = useAxiosAPIcall()
  const location = useLocation()
  const navigate = useNavigate()
  const { minutes, setMinutes, setIsProctoringSet } = GlobalState()
  const params = useParams()
  const { video_token: videoTokenParam, user_id: userIDParam } = params
  const { getDeviceInfo } = useDeviceInfo()

  // ── Extract user_id / video_token with 2mgs support ──────
  const pathSegments        = window.location.pathname.split('/').filter(s => s !== '')
  const stepInstrIndex      = pathSegments.findIndex(s => s.toLowerCase() === 'stepinstruction')
  const has2mgs             = stepInstrIndex !== -1 && pathSegments[stepInstrIndex + 1] === '2mgs'
  const userID              = has2mgs ? (pathSegments[stepInstrIndex + 2] || userIDParam) : (userIDParam || '')
  const videoToken          = has2mgs ? (pathSegments[stepInstrIndex + 3] || videoTokenParam) : (videoTokenParam || '')

  // ── State ─────────────────────────────────────────────────
  const [isLoading,              setIsLoading]              = useState(true)
  const [jobData1,               setJobData1]               = useState({})
  const [jobData2,               setJobData2]               = useState({})
  const [Name,                   setName]                   = useState('')
  const [expiration,             setExpiration]             = useState(false)
  const [refno,                  setRefno]                  = useState('')
  const [Instructionsscreen,     setInstructionsscreen]     = useState(true)
  const [switch_skills,          setSwitch]                 = useState('')
  const [proctoring,             setProctoring]             = useState(false)
  const [selectedLanguage,       setSelectedLanguage]       = useState('en')
  const [selectedInterviewLanguage, setSelectedInterviewLanguage] = useState(undefined)
  const [showTimer,              setShowTimer]              = useState(false)
  const [credentials,            setCredentials]            = useState(null)
  const [consent1,               setConsent1]               = useState(false)
  const [consent2,               setConsent2]               = useState(false)
  const [assessment_id,          setAssessment_id]          = useState(location?.state?.assessment_id)
  const [video_id]                                          = useState(location?.state?.video_id)
  const [assessment_result_id]                              = useState(location?.state?.assessment_result_id)
  const [selectedIdImg,          setSelectedIdImg]          = useState(null)
  const [errorMessageForFile,    setErrorMessageForFile]    = useState('')
  const [initToken,              setInitToken]              = useState(null)
  const [assessmentid,           setAssessmentid]           = useState('')
  const [interviewUsecase,       setInterviewUsecase]       = useState('')
  const [showSpinner,            setShowSpinner]            = useState(false)
  const [showSpinner2,           setShowSpinner2]           = useState(false)
  const [isNextButtonLoading,    setIsNextButtonLoading]    = useState(false)
  const [isButtonClicked,        setIsButtonClicked]        = useState(false)
  const [isOnline,               setIsOnline]               = useState(navigator.onLine)
  const [isMobile,               setIsMobile]               = useState(window.innerWidth <= 480)
  const [isDesktop,              setIsDesktop]              = useState(window.innerWidth > 768)
  const [deviceInfo,             setDeviceInfo]             = useState(null)
  const [reference_no]                                      = useState(location?.state?.reference_no)
  const [setupStep,              setSetupStep]              = useState(1)
  const [cameraReady,            setCameraReady]            = useState(false)
  const [capturedPhoto,          setCapturedPhoto]          = useState('')
  const [cameraError,            setCameraError]            = useState('')
  const [micReady,               setMicReady]               = useState(false)
  const [micError,               setMicError]               = useState('')
  const [micLevels,              setMicLevels]              = useState([18, 24, 30, 18, 12, 8, 6, 4, 3, 2, 2, 2])
  const [screenShareReady,       setScreenShareReady]       = useState(false)
  const [fullscreenReady,        setFullscreenReady]        = useState(false)
  const [screenError,            setScreenError]            = useState('')
  const [showFullscreenPrompt,   setShowFullscreenPrompt]   = useState(false)

  const speedInfo        = BandwidthDetector()
  const hasRedirectedRef = useRef(false)
  const apEventHandlers  = useRef({})
  const cameraVideoRef   = useRef(null)
  const cameraCanvasRef  = useRef(null)
  const cameraStreamRef  = useRef(null)
  const micStreamRef     = useRef(null)
  const screenStreamRef  = useRef(null)
  const audioContextRef  = useRef(null)
  const analyserRef      = useRef(null)
  const micAnimationRef  = useRef(null)

  // ── Derived ───────────────────────────────────────────────
  const instructions = jobData2?.multilingual?.[0] === 'arabic' ? arabicInstructions
    : jobData2?.multilingual?.[0] === 'italian'  ? italicInstructions
    : jobData2?.multilingual?.[0] === 'hindi'    ? hindiInstructions
    : jobData2?.multilingual?.[0] === 'kannada'  ? kannadaInstruction
    : jobData2?.multilingual?.[0] === 'german'   ? germanInstructions
    : englishInstructions

  const enterpriseConfig        = ENTERPRISE_LANG_CONFIG[jobData2?.enterprise_id] || { showDropdown: false, defaultLanguage: 'english', options: [] }
  const isPreferredLangEnabled  = interviewUsecase === 'ai_interview' && Object.keys(ENTERPRISE_LANG_CONFIG).includes(jobData2?.enterprise_id)
  const shouldShowLangDropdown  = isPreferredLangEnabled && enterpriseConfig.showDropdown
  const candidateName           = (Name || jobData1.name || '').trim()
  const isButtonDisabled        = !candidateName || (shouldShowLangDropdown && !selectedInterviewLanguage)

  const inputDate    = jobData2.end_date ? new Date(jobData2.end_date) : new Date()
  const formattedDate = `${inputDate.getDate()} ${MONTHS[inputDate.getMonth()]} ${inputDate.getFullYear()}`
  const introInstructions = [
    ...DEFAULT_INTRO_INSTRUCTIONS.slice(0, 7),
    minutes
      ? `You have ${minutes} minutes to complete the assessment. Ensure you have uninterrupted time.`
      : 'Ensure you have uninterrupted time to complete the assessment.',
    ...DEFAULT_INTRO_INSTRUCTIONS.slice(7),
  ]
  const setupStepValid = (
    (setupStep === 1 && !!candidateName)
    || (setupStep === 2 && cameraReady && !!capturedPhoto)
    || (setupStep === 3 && micReady)
    || (setupStep === 4 && screenShareReady && fullscreenReady)
    || setupStep === 5
    || setupStep === 6
  )

  const stopCameraStream = useCallback(() => {
    cameraStreamRef.current?.getTracks?.().forEach(track => track.stop())
    cameraStreamRef.current = null
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null
    setCameraReady(false)
  }, [])

  const stopMicStream = useCallback(() => {
    if (micAnimationRef.current) cancelAnimationFrame(micAnimationRef.current)
    micAnimationRef.current = null
    micStreamRef.current?.getTracks?.().forEach(track => track.stop())
    micStreamRef.current = null
    analyserRef.current = null
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
    setMicReady(false)
  }, [])

  const stopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks?.().forEach(track => track.stop())
    screenStreamRef.current = null
    setScreenShareReady(false)
    setFullscreenReady(Boolean(document.fullscreenElement))
    setShowFullscreenPrompt(false)
  }, [])

  // ── Effects ───────────────────────────────────────────────
  useEffect(() => {
    const path = window.location.pathname.toLowerCase()
    if (path.includes('/2mgs/')) { localStorage.setItem('has2mgsFlag', 'true') }

    const handleOnline  = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online',  handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online',  handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    const handleResize = async () => {
      setIsMobile(window.innerWidth <= 480)
      setIsDesktop(window.innerWidth > 768)
      const info = await getDeviceInfo()
      setDeviceInfo(info)
    }
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    const handleFullscreen = () => {
      const isFullscreen = Boolean(document.fullscreenElement)
      setFullscreenReady(isFullscreen)
      setShowFullscreenPrompt(setupStep >= 4 && screenShareReady && !isFullscreen)
    }
    document.addEventListener('fullscreenchange', handleFullscreen)
    return () => document.removeEventListener('fullscreenchange', handleFullscreen)
  }, [setupStep, screenShareReady])

  useEffect(() => () => {
    stopCameraStream()
    stopMicStream()
    stopScreenShare()
  }, [stopCameraStream, stopMicStream, stopScreenShare])

  // Speed-check warning
  useEffect(() => {
    if (speedInfo !== null && speedInfo.downloadSpeed * 5 < 3) {
      console.warn('[StepInstruction] Low bandwidth detected')
    }
  }, [speedInfo])

  // Consent2 auto-approve if no communication skill
  useEffect(() => {
    if (switch_skills?.communication_skill === false) setConsent2(true)
  }, [switch_skills])

  // Back-navigation lock when expired
  useEffect(() => {
    const expiredRaw = localStorage.getItem('assessmentExpiredOrCompleted')
    if (expiredRaw) {
      try {
        const d = JSON.parse(expiredRaw)
        if (d.userId === userID && d.token === videoToken) {
          setExpiration(true)
          window.history.replaceState(null, '', window.location.href)
          window.history.pushState(null, '', window.location.href)
        }
      } catch (_) {}
    }
    const handlePop = () => {
      const raw = localStorage.getItem('assessmentExpiredOrCompleted')
      if (raw) {
        try {
          const d = JSON.parse(raw)
          if (d.userId === userID && d.token === videoToken) {
            window.history.pushState(null, '', window.location.href)
            setExpiration(true)
          }
        } catch (_) {}
      }
    }
    window.addEventListener('popstate', handlePop)
    return () => window.removeEventListener('popstate', handlePop)
  }, [userID, videoToken])

  const markExpired = useCallback(() => {
    if (userID && videoToken) {
      localStorage.setItem('assessmentExpiredOrCompleted', JSON.stringify({ userId: userID, token: videoToken, timestamp: Date.now() }))
      window.history.replaceState(null, '', window.location.href)
      window.history.pushState(null, '', window.location.href)
    }
  }, [userID, videoToken])

  // ── Fetch assessment_result ───────────────────────────────
  useEffect(() => {
    localStorage.setItem('hash', window.location.hash)
    localStorage.removeItem('writting_skills')
    localStorage.removeItem('autoProctorCredentials')
    localStorage.removeItem('apCredentials')
    localStorage.removeItem('current_page_index')
    localStorage.removeItem('timeSpentInAssessment')
    localStorage.removeItem('isProctoringStopped')
    localStorage.removeItem('lang')

    setIsLoading(true)
    apiCallRequestWithoutToken(
      { url: `${apiConfig.base_url_candidate_pov}/read/assessment_result?user_id=${userID}&video_token=${videoToken}`, method: 'get', payloadData: '' },
      (response) => {
        if (response.data.assessment_result_data?.hasOwnProperty('message')) {
          setExpiration(true); markExpired(); setIsLoading(false); return
        }
        const d = response.data.assessment_result_data
        setJobData1(d)
        setRefno(d.reference_no)
        setName(d.name)
        if (!assessment_id && d.assessment_id) setAssessment_id(d.assessment_id)
        if (!assessment_id && !d.assessment_id) setIsLoading(false)
      },
      (error) => {
        if (error?.data?.hasOwnProperty('message') || error?.hasOwnProperty('message')) {
          setExpiration(true); markExpired()
        }
        setIsLoading(false)
      },
    )
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fetch assessment data once assessment_id is known ─────
  useEffect(() => {
    if (!assessment_id) return
    apiCallRequestWithoutToken(
      { url: `${apiConfig.base_url_candidate_pov}/read/get_assessment?assessment_id=${assessment_id}&user_id=${userID}&video_token=${videoToken}`, method: 'get', payloadData: '' },
      (response2) => {
        const d = response2.data.assessment_data
        setAssessmentid(response2.data.assessment_id)
        setJobData2(d)
        setSwitch(d.switchNavigate)
        setInterviewUsecase(d.assessment_report_type)
        if (d.hasOwnProperty('required_time')) setMinutes(d.required_time !== '' ? d.required_time : '')
        if (d.hasOwnProperty('proctoring'))    setProctoring(d.proctoring)
        if (d?.multilingual?.[0] === 'arabic') setSelectedLanguage('ar')
        else if (d?.multilingual?.[0])          setSelectedLanguage('en')
        if (d?.proctoring_type === 'premium')  getProctoringToken()
      },
      (error) => { setIsLoading(false); handleApiError(error?.data ?? error) },
    )
  }, [assessment_id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Hide spinner once both data sets are loaded
  useEffect(() => {
    if (jobData1 && Object.keys(jobData1).length > 0 && jobData2 && Object.keys(jobData2).length > 0) {
      setIsLoading(false)
    }
  }, [jobData1, jobData2])

  // Fetch autoproctor credentials (non-premium)
  useEffect(() => {
    if (jobData2?.proctoring_type === 'premium' || !videoToken) return
    apiCallRequestWithoutToken(
      { url: `${apiConfig.base_url_candidate_pov}/read/autoproctor_config?video_token=${videoToken}&user_id=${userID}`, method: 'get', payloadData: '' },
      (response) => setCredentials(response.data),
      (error)    => handleApiError(error?.data ?? error),
    )
  }, [videoToken, jobData2?.proctoring_type]) // eslint-disable-line react-hooks/exhaustive-deps

  // Default interview language from enterprise config
  useEffect(() => {
    if (jobData2?.enterprise_id && interviewUsecase === 'ai_interview') {
      const lang = {
        '7d3e5caa-f164-44e6-a22c-55e483717a08': 'english',
        'ae635f4a-a078-4f00-85e1-82f21a95de45': 'english',
        'fc0b6eaa-0ba9-4694-94f5-0993558b78f9': 'hindi',
        '4cba268d-b2be-4147-915e-8a757a2db5d6': 'english',
      }[jobData2.enterprise_id]
      if (lang && !selectedInterviewLanguage) setSelectedInterviewLanguage(lang)
    }
  }, [jobData2?.enterprise_id, interviewUsecase]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Premium proctoring token ──────────────────────────────
  const getProctoringToken = async () => {
    try {
      const response = await new Promise((resolve, reject) => {
        apiCallRequestWithoutToken(
          { url: `${apiConfig.base_url_candidate_pov}/create/generate_proctoring_token?assessment_id=${assessment_id}&assessment_result_id=${assessment_result_id}&user_id=${userID}`, method: 'post', payloadData: '' },
          resolve, reject,
        )
      })
      if (response?.data?.token) setInitToken(response.data.token)
    } catch (error) {
      handleApiError(error?.response?.data ?? error?.message)
    }
  }

  // ── Consent record ────────────────────────────────────────
  const recordConsent = () => {
    apiCallRequestWithoutToken(
      {
        url: `${apiConfig.base_url_candidate_pov}/update/update_assessment_result?assessment_result_id=${assessment_result_id}&user_id=${userID}&video_token=${videoToken}`,
        method: 'post',
        payloadData: JSON.stringify({ assessment_consent1: 'yes', assessment_consent2: 'yes', consent_timestamp: new Date(Date.now()) }),
      },
      () => {},
      (error) => handleApiError(error?.data ?? error),
    )
  }

  // ── AutoProctor init ──────────────────────────────────────
  const initProctoring = () => {
    if (localStorage.getItem('isProctoringStopped') === 'stopped') { setShowSpinner(false); return Promise.resolve() }
    if (jobData2?.proctoring_type === 'premium') {
      if (window.proctoringSession?.start) window.proctoringSession.start()
      setShowSpinner(false); return Promise.resolve()
    }
    return new Promise((resolve, reject) => {
      try {
        if (!window.AutoProctor || typeof window.AutoProctor !== 'function') {
          setShowSpinner(false); return reject(new Error('AutoProctor SDK not loaded'))
        }
        if (!credentials) {
          setShowSpinner(false); return reject(new Error('Proctoring credentials not available'))
        }
        let creds = credentials
        try { const stored = localStorage.getItem('apCredentials'); if (stored) creds = JSON.parse(stored) } catch (_) {}
        localStorage.setItem('apCredentials', JSON.stringify(creds))

        const apInstance = new window.AutoProctor(creds)

        const onStarted = () => { setShowSpinner(false); setIsProctoringSet(true); resolve() }
        window.addEventListener('apMonitoringStarted', onStarted, { once: true })
        apEventHandlers.current.apMonitoringStarted = { eventName: 'apMonitoringStarted', fn: onStarted }

        apInstance.setup(PROCTORING_OPTIONS).then(() => apInstance.start()).catch(err => {
          setShowSpinner(false); reject(err)
        })
      } catch (err) {
        setShowSpinner(false); reject(err)
      }
    })
  }

  // ── Submit / next step ────────────────────────────────────
  const handleSubmit = async (event) => {
    event?.preventDefault?.()
    setIsButtonClicked(true)

    if (jobData2?.government_id_required && !selectedIdImg) {
      setErrorMessageForFile('Please upload your government-issued ID card.')
      setIsButtonClicked(false); return
    }
    if (shouldShowLangDropdown && !selectedInterviewLanguage) {
      alert('Please select interview language'); setIsButtonClicked(false); return
    }

    let interviewLanguageToUse = selectedInterviewLanguage || enterpriseConfig.defaultLanguage || 'english'
    const data = JSON.stringify({ assessment_started: true, name: candidateName, interviewLanguage: interviewLanguageToUse, deviceInfo })

    const proceedToNextStep = async () => {
      if (proctoring) {
        try {
          setIsNextButtonLoading(true); setShowSpinner2(true)
          await initProctoring()
          await new Promise(r => setTimeout(r, 100))
        } catch (_) {
          console.warn('Proctoring init failed — continuing anyway')
        } finally {
          setIsNextButtonLoading(false); setShowSpinner2(false)
        }
      } else {
        setIsLoading(true)
      }

      // Record name + language to backend (fire and forget)
      apiCallRequestWithoutToken(
        { url: `${apiConfig.base_url_candidate_pov}/update/update_assessment_result?assessment_result_id=${assessment_result_id}&user_id=${userID}&video_token=${videoToken}`, method: 'post', payloadData: data },
        () => {},
        (error) => { handleApiError(error?.data ?? error); setIsLoading(false); setIsButtonClicked(false) },
      )

      setTimeout(() => { setIsLoading(false) }, 1000)

      setTimeout(() => {
        const has2mgsFlag = localStorage.getItem('has2mgsFlag') === 'true'
        const pathPrefix  = has2mgsFlag ? '/2mgs' : ''
        navigate(`/stepAssessment${pathPrefix}/${userID}/${videoToken}`, {
          state: {
            userID, videoToken,
            videoQuestions:            jobData2.video_questions,
            reference_number:          reference_no,
            video_id,
            technical_skill_question:  jobData2.technical_skill_question,
            aptitude_skill_question:   jobData2?.aptitude_skill_question,
            writting_skills:           jobData2.written_skills,
            typing_skill:              jobData2.typing_skill,
            video_question_answered:   '',
            additional_instruction:    jobData2.additional_instruction,
            attention_to_detail_question: jobData2?.attention_to_detail_question,
            switch_skills,
            language:         selectedLanguage,
            pages:            jobData2.formatted_surveyjs_questions,
            assessment_result_id,
            jobData2,
            jobData1,
            name:             candidateName,
            proctoring,
            showTimer,
            initToken,
            credentials,
            assessmentid,
            interviewUsecase,
          },
        })
      }, 1000)
    }

    // If no government ID to upload, go straight
    if (!selectedIdImg) { await proceedToNextStep(); return }

    // Upload government ID first
    const contentType     = selectedIdImg.type
    const uploadPostUrl   = `${apiConfig.base_url_candidate_pov}/create/secure_upload?upload=candidate-government-id&assessment_result_id=${assessment_result_id}&file_name=${encodeURIComponent(selectedIdImg.name || '')}&user_id=${userID}`
    const postHeaders     = { 'Content-Type': contentType }
    if (localStorage.getItem('has2mgsFlag') === 'true') { postHeaders['auth_provider'] = 'gcp'; postHeaders['region'] = 'me-central2' }

    axios({ method: 'post', url: uploadPostUrl, headers: postHeaders, data: '' })
      .then(res => {
        const uploadUrl = res.data?.upload_url
        if (!uploadUrl) return Promise.reject(new Error('Missing upload URL'))
        return selectedIdImg.arrayBuffer().then(buf =>
          axios.request({ method: 'PUT', url: uploadUrl, headers: { 'Content-Type': contentType }, data: buf })
        )
      })
      .then(async () => { await proceedToNextStep() })
      .catch((error) => { handleApiError(error?.response?.data ?? error?.message); setIsLoading(false); setIsButtonClicked(false) })
  }

  const clickToStartAssessment = () => {
    if (consent1 && consent2) {
      recordConsent()
      setSetupStep(1)
      setInstructionsscreen(false)
    } else {
      alert(instructions.consentErrorMessage || 'Please accept all consent checkboxes before proceeding.')
    }
  }

  const startCameraCheck = async () => {
    try {
      setCameraError('')
      setCapturedPhoto('')
      stopCameraStream()
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      cameraStreamRef.current = stream
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream
        await cameraVideoRef.current.play().catch(() => {})
      }
      setCameraReady(true)
    } catch (error) {
      setCameraReady(false)
      setCameraError('Camera access is required to continue.')
    }
  }

  const captureCameraPhoto = () => {
    if (!cameraVideoRef.current || !cameraCanvasRef.current) return
    const canvas = cameraCanvasRef.current
    const video = cameraVideoRef.current
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    const context = canvas.getContext('2d')
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    setCapturedPhoto(canvas.toDataURL('image/png'))
  }

  const retakeCameraPhoto = async () => {
    setCapturedPhoto('')
    await startCameraCheck()
  }

  const startMicCheck = async () => {
    try {
      setMicError('')
      stopMicStream()
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      micStreamRef.current = stream
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      const audioContext = new AudioCtx()
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 64
      const source = audioContext.createMediaStreamSource(stream)
      source.connect(analyser)
      audioContextRef.current = audioContext
      analyserRef.current = analyser

      const sample = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        analyser.getByteFrequencyData(sample)
        const bars = Array.from({ length: 12 }, (_, index) => {
          const slice = sample.slice(index * 2, index * 2 + 2)
          const avg = slice.length ? slice.reduce((sum, value) => sum + value, 0) / slice.length : 0
          return Math.max(6, Math.min(44, Math.round(avg / 5)))
        })
        setMicLevels(bars)
        micAnimationRef.current = requestAnimationFrame(tick)
      }

      tick()
      setMicReady(true)
    } catch (error) {
      setMicReady(false)
      setMicError('Microphone access is required to continue.')
    }
  }

  const startScreenShareCheck = async () => {
    try {
      setScreenError('')
      stopScreenShare()
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
      const track = stream.getVideoTracks?.()[0]
      const displaySurface = track?.getSettings?.().displaySurface
      if (displaySurface && displaySurface !== 'monitor') {
        stream.getTracks().forEach(item => item.stop())
        setScreenShareReady(false)
        setScreenError('Please select Entire Screen to continue.')
        return
      }
      if (track) {
        track.onended = () => {
          setScreenShareReady(false)
          setScreenError('Screen sharing stopped. Please share your Entire Screen again.')
        }
      }
      screenStreamRef.current = stream
      setScreenShareReady(true)
      setFullscreenReady(Boolean(document.fullscreenElement))
      if (document.fullscreenElement) {
        setScreenError('')
      }
    } catch (error) {
      setScreenShareReady(false)
      setScreenError('Screen share is required. Please select Entire Screen.')
    }
  }

  const enableFullscreenMode = async () => {
    try {
      await document.documentElement.requestFullscreen()
      setFullscreenReady(true)
      setShowFullscreenPrompt(false)
      setScreenError('')
    } catch (error) {
      setFullscreenReady(false)
      setScreenError('Fullscreen must be enabled to continue.')
    }
  }

  const goToNextSetupStep = () => {
    if (setupStepValid && setupStep < 6) setSetupStep(prev => prev + 1)
  }

  const goToPreviousSetupStep = () => {
    if (setupStep > 1) setSetupStep(prev => prev - 1)
  }

  // ─────────────────────────────────────────────────────────────
  // UI
  // ─────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="fullscreen-spinner">
        <div className="flex flex-col items-center gap-3">
          <div className="spinner" />
          <p className="text-sm text-slate-500 font-medium">Loading your interview…</p>
        </div>
      </div>
    )
  }

  if (expiration) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 p-6">
        <div className="bg-white rounded-2xl shadow-xl p-10 max-w-md text-center border border-slate-100">
          <div className="text-5xl mb-4">⏰</div>
          <h2 className="text-xl font-bold text-red-600 mb-2">{instructions.token_expired || 'Token Expired'}</h2>
          <p className="text-slate-500 text-sm">
            This interview link has expired.<br />
            Contact <a href="mailto:support@edmyst.com" className="text-blue-600 hover:underline">support@edmyst.com</a> for help.
          </p>
        </div>
      </div>
    )
  }

  // ── Instructions / Consent screen ────────────────────────
  if (Instructionsscreen) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center p-4"
        style={{
          backgroundImage: isDesktop
            ? `url(${ComputerBackgroundDesktop})`
            : `linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, #236cf3 40%, #1448E7 100%), url(${isMobile ? ComputerBackgroundMobile : ComputerBackground})`,
          backgroundSize: isDesktop ? 'cover' : '100% 100vh, 100% auto',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          backgroundAttachment: 'fixed',
        }}
      >
        <img src={ReceiptLogo} alt="Logo" className="w-12 h-12 object-contain mb-3" />

        <div className="bg-white rounded-[1.4rem] shadow-2xl p-4 md:p-6 w-full max-w-5xl">
          <h1 className="text-slate-900 text-xl md:text-3xl font-bold text-center leading-tight mb-4 md:mb-6">
            Audio Interview-based Skills Assessment
          </h1>

          <div className="max-w-4xl mx-auto">
            <ul className="list-disc pl-5 md:pl-6 space-y-1.5 text-slate-900 text-xs md:text-sm leading-5">
              {introInstructions.map((item) => (
                <li key={item}>
                  {minutes && item === `You have ${minutes} minutes to complete the assessment. Ensure you have uninterrupted time.` ? (
                    <>
                      You have <strong>{minutes} minutes</strong> to complete the assessment. Ensure you have uninterrupted time.
                    </>
                  ) : item}
                </li>
              ))}
            </ul>

            {shouldShowLangDropdown && (
              <div className="mt-5 max-w-sm">
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                  {instructions.PreferredLanguage || 'Preferred Language'}
                </label>
                <select
                  value={selectedInterviewLanguage || ''}
                  onChange={e => setSelectedInterviewLanguage(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="">Select language…</option>
                  {enterpriseConfig.options.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            )}

            {jobData2?.government_id_required && (
              <div className="mt-4 max-w-sm">
                <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">
                  Government ID (required)
                </label>
                <input
                  type="file"
                  accept={GOVERNMENT_ID_ALLOWED_MIME_TYPES.join(',')}
                  onChange={e => {
                    const file = e.target.files[0]
                    if (!file) { setErrorMessageForFile(''); setSelectedIdImg(null); return }
                    if (!GOVERNMENT_ID_ALLOWED_MIME_TYPES.includes(file.type)) { setErrorMessageForFile('Invalid file type.'); setSelectedIdImg(null); return }
                    if (file.size > 5 * 1024 * 1024) { setErrorMessageForFile('Max 5 MB.'); setSelectedIdImg(null); return }
                    setErrorMessageForFile(''); setSelectedIdImg(file)
                  }}
                  className="w-full text-sm text-slate-700 border border-slate-200 rounded-lg px-3 py-2.5 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:text-xs file:font-semibold"
                />
                {errorMessageForFile && <p className="text-xs text-red-500 mt-2">{errorMessageForFile}</p>}
              </div>
            )}

            <div className="mt-5 space-y-1.5">
              <ConsentCheckbox
                id="c1" checked={consent1} onChange={e => setConsent1(e.target.checked)}
                label="I understand that I cannot terminate the assessment midway and my responses may not be saved in such an event."
                large
              />
              <ConsentCheckbox
                id="c2" checked={consent2} onChange={e => setConsent2(e.target.checked)}
                label="I consent to AI-assisted analysis of my responses and allow any selfie video and resulting analysis to be used for research purposes."
                large
              />
            </div>

            <div className="mt-5 flex justify-center">
              {!expiration && (
                <button
                  onClick={clickToStartAssessment}
                  disabled={!consent1 || !consent2}
                  className="min-w-[180px] bg-gradient-to-r from-blue-600 to-indigo-600 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed text-white px-5 py-2 rounded-lg font-semibold text-sm shadow-lg shadow-blue-600/25 hover:shadow-blue-600/40 transition-all active:scale-95"
                >
                  Continue
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ── Main form (name + submit) ─────────────────────────────
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{
        backgroundImage: isDesktop
          ? `url(${ComputerBackgroundDesktop})`
          : `linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, #236cf3 40%, #1448E7 100%), url(${isMobile ? ComputerBackgroundMobile : ComputerBackground})`,
        backgroundSize: isDesktop ? 'cover' : '100% 100vh, 100% auto',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundAttachment: 'fixed',
      }}
    >
      {(showSpinner || showSpinner2) && (
        <div className="fullscreen-spinner">
          <div className="flex flex-col items-center gap-3">
            <div className="spinner" />
            <p className="text-sm text-slate-500">Please wait…</p>
          </div>
        </div>
      )}

      <div className="w-full max-w-[68rem] rounded-[1.35rem] bg-white/95 backdrop-blur-sm shadow-2xl border border-white/60 px-4 py-4 md:px-6 md:py-5">
        <div className="flex gap-1.5 md:gap-2 mb-2.5 md:mb-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={`h-2 flex-1 rounded-full ${index < setupStep ? 'bg-blue-600' : 'bg-slate-200'}`} />
          ))}
        </div>
        <p className="text-slate-500 text-xs md:text-sm mb-3">Step {setupStep} of 6</p>
        <div className="min-h-[390px] flex flex-col">
          {setupStep === 1 && (
            <SetupStepShell icon={<Sparkles className="w-8 h-8 text-blue-600" />} iconTone="blue" title="Welcome to your AI Interview" description="This quick setup ensures your camera, microphone and browser are ready before you start.">
              <div className="mx-auto w-full max-w-3xl rounded-[1rem] border border-slate-200 bg-white shadow-lg p-3.5 md:p-4 space-y-3">
                <SetupFeature icon={<Clock3 className="w-6 h-6 text-blue-500" />} title="Duration" description={`Approx. ${minutes || 30} minutes`} />
                <SetupFeature icon={<Shield className="w-6 h-6 text-emerald-500" />} title="Proctored" description="Camera, microphone and screen will be monitored throughout." />
                <SetupFeature icon={<Headphones className="w-6 h-6 text-amber-500" />} title="No Earphones" description="Use your device's built-in speakers and microphone only." />
                <div className="grid gap-2.5 md:grid-cols-2 pt-1 text-xs md:text-sm text-slate-600">
                  <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-left md:col-span-2">
                    <label className="text-xs uppercase tracking-wide text-slate-400">{instructions.Name || 'Name'}</label>
                    <input
                      type="text"
                      value={Name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Enter your full name"
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  </div>
                  <MiniInfo label="Email" value={jobData1.email || '-'} />
                  {jobData2.organization && <MiniInfo label={instructions.Organization || 'Organization'} value={jobData2.organization} />}
                  <MiniInfo label={instructions.AssessmentEndDate || 'End Date'} value={formattedDate} />
                  {jobData2.title && <MiniInfo label={instructions.AssessmentPurpose || 'Assessment Purpose'} value={jobData2.title} />}
                </div>
              </div>
            </SetupStepShell>
          )}
          {setupStep === 2 && (
            <SetupStepShell icon={<Camera className="w-8 h-8 text-violet-600" />} iconTone="violet" title="Verify Camera & Capture Photo" description="Start your camera, then capture a clear photo of yourself for identity verification.">
              <div className="mx-auto w-full max-w-4xl">
                <div className="rounded-[1rem] overflow-hidden bg-slate-900 border border-slate-800 shadow-xl aspect-video flex items-center justify-center relative">
                  {capturedPhoto ? <img src={capturedPhoto} alt="Captured verification" className="absolute inset-0 h-full w-full object-cover" /> : <>
                    <video ref={cameraVideoRef} autoPlay muted playsInline className={`h-full w-full object-cover ${cameraReady ? 'block' : 'hidden'}`} />
                    {!cameraReady && <div className="text-center text-slate-300"><Camera className="w-8 h-8 mx-auto mb-2 opacity-70" /><p className="text-sm">Click below to start camera</p></div>}
                  </>}
                </div>
                <canvas ref={cameraCanvasRef} className="hidden" />
                <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                  <button type="button" onClick={startCameraCheck} className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm text-white font-semibold shadow-lg">{cameraReady ? 'Restart Camera' : 'Start Camera'}</button>
                  <button type="button" onClick={captureCameraPhoto} disabled={!cameraReady} className="rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm text-white font-semibold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
                    {capturedPhoto ? 'Photo Captured' : 'Capture Verification Photo'}
                  </button>
                  {capturedPhoto && (
                    <button type="button" onClick={retakeCameraPhoto} className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm text-slate-800 font-semibold">
                      Retake Photo
                    </button>
                  )}
                </div>
                <div className="mt-6 space-y-2.5 max-w-2xl mx-auto">
                  <ChecklistItem done={cameraReady} text="Face the camera directly and stay centered." />
                  <ChecklistItem done={!!capturedPhoto} text="Capture a clear photo before continuing." />
                </div>
                {cameraError && <p className="mt-4 text-center text-sm text-red-500">{cameraError}</p>}
              </div>
            </SetupStepShell>
          )}
          {setupStep === 3 && (
            <SetupStepShell icon={<Mic className="w-8 h-8 text-teal-600" />} iconTone="teal" title="Test Your Audio" description="Check that your microphone is working properly before starting.">
              <div className="mx-auto w-full max-w-3xl rounded-[1rem] border border-slate-200 bg-white shadow-lg p-3.5 md:p-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-xl bg-blue-50 flex items-center justify-center"><Mic className="w-5 h-5 text-blue-600" /></div>
                    <div><h3 className="text-base font-semibold text-slate-900">Microphone</h3><p className="text-xs text-slate-500">Allow browser microphone access</p></div>
                  </div>
                  <div className={`text-xs md:text-sm font-semibold ${micReady ? 'text-emerald-600' : 'text-slate-400'}`}>{micReady ? 'Active' : 'Not active'}</div>
                </div>
                <div className="mt-6 flex items-end gap-1.5 h-16 px-1">
                  {micLevels.map((height, index) => <div key={`${height}-${index}`} className="w-2.5 rounded-full bg-gradient-to-t from-blue-700 to-indigo-400 transition-all duration-100" style={{ height: Math.max(6, Math.round(height * 0.8)) }} />)}
                </div>
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  <button type="button" onClick={startMicCheck} className="rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm text-red-600 font-semibold">{micReady ? 'Restart Mic' : 'Start Mic'}</button>
                  <button type="button" onClick={stopMicStream} className="rounded-xl bg-red-600 px-5 py-2.5 text-sm text-white font-semibold">Stop Mic</button>
                </div>
                <div className="mt-6 mx-auto max-w-2xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 text-center">
                  Earphones and headphones are typically <strong>not allowed</strong>. Use your device&apos;s built-in speakers and microphone.
                </div>
                {micError && <p className="mt-4 text-center text-sm text-red-500">{micError}</p>}
              </div>
            </SetupStepShell>
          )}
          {setupStep === 4 && (
            <SetupStepShell icon={<Shield className="w-8 h-8 text-amber-600" />} iconTone="amber" title="Secure Environment" description="We need screen sharing and fullscreen mode to proctor this interview securely.">
              <div className="mx-auto w-full max-w-4xl space-y-4">
                <SecureActionCard icon={<Monitor className="w-6 h-6 text-blue-500" />} title="Screen Share" subtitle={screenShareReady ? 'Entire Screen selected' : 'Select Entire Screen'} buttonLabel={screenShareReady ? 'Sharing' : 'Start'} disabled={false} completed={screenShareReady} onClick={startScreenShareCheck} />
                <SecureActionCard icon={<Maximize className="w-6 h-6 text-violet-400" />} title="Fullscreen" subtitle={fullscreenReady ? 'Fullscreen enabled' : 'Enable fullscreen mode'} buttonLabel={fullscreenReady ? 'Enabled' : 'Enable'} disabled={!screenShareReady} completed={fullscreenReady} onClick={enableFullscreenMode} />
                {screenError && <p className="text-center text-red-500 text-sm">{screenError}</p>}
              </div>
            </SetupStepShell>
          )}
          {setupStep === 5 && (
            <SetupStepShell icon={<Volume2 className="w-8 h-8 text-emerald-600" />} iconTone="teal" title="Tips for Success" description="A few guidelines before you begin.">
              <div className="mx-auto w-full max-w-4xl space-y-3">
                {['Speak clearly and at a natural pace.', 'Do not read from notes or other screens.', 'Stay focused on the camera throughout.', 'Ensure a quiet environment and ensure you are alone.'].map((tip) => <TipCard key={tip} text={tip} />)}
                <div className="rounded-[0.95rem] border border-red-200 bg-red-50 px-4 py-3 text-sm md:text-base text-red-600 font-semibold">If you take any help, you will be failed.</div>
              </div>
            </SetupStepShell>
          )}
          {setupStep === 6 && (
            <SetupStepShell icon={<Check className="w-8 h-8 text-emerald-600" />} iconTone="green" title="You're All Set!" description="Your hardware is verified and the environment is secure. Take a deep breath and start when you are ready.">
              <div className="mx-auto w-full max-w-3xl rounded-[0.95rem] border border-slate-200 bg-white shadow-sm p-3.5 mb-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-900 overflow-hidden aspect-video flex items-center justify-center">
                    {capturedPhoto ? (
                      <img src={capturedPhoto} alt="Verified candidate" className="h-full w-full object-cover" />
                    ) : (
                      <div className="text-slate-300 text-sm">Camera verified</div>
                    )}
                  </div>
                  <div className="space-y-3 text-left">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">Candidate</p>
                      <p className="text-base font-semibold text-slate-800">{candidateName || '-'}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-400">Microphone</p>
                      <div className="mt-2 flex items-end gap-1 h-10">
                        {micLevels.map((height, index) => (
                          <div key={`final-${height}-${index}`} className="w-2 rounded-full bg-gradient-to-t from-blue-700 to-indigo-400" style={{ height: Math.max(4, Math.round(height * 0.6)) }} />
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 text-xs md:text-sm">
                      <StatusPill done={cameraReady} label="Camera Ready" />
                      <StatusPill done={micReady} label="Mic Ready" />
                      <StatusPill done={screenShareReady} label="Screen Shared" />
                      <StatusPill done={fullscreenReady} label="Fullscreen On" />
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-center pt-2">
                <button type="button" onClick={handleSubmit} disabled={isNextButtonLoading || isButtonClicked} className="rounded-[0.95rem] bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 text-white text-sm md:text-base font-semibold shadow-[0_14px_30px_rgba(16,185,129,0.28)] disabled:opacity-50 disabled:cursor-not-allowed">
                  {isNextButtonLoading ? 'Initializing…' : 'Start Interview'}
                </button>
              </div>
            </SetupStepShell>
          )}
          {false && (
            <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name (editable) */}
          <FormRow label={instructions.Name || 'Name'}>
            <input
              type="text" required value={Name}
              onChange={e => setName(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              placeholder="Enter your full name"
            />
          </FormRow>

          {/* Email (read-only) */}
          <FormRow label="Email">
            <input type="text" disabled value={jobData1.email || ''} className="w-full border border-slate-100 bg-slate-50 rounded-lg px-3 py-2 text-sm text-slate-500" />
          </FormRow>

          {/* Organization */}
          {jobData2.organization && (
            <FormRow label={instructions.Organization || 'Organization'}>
              <input type="text" disabled value={jobData2.organization} className="w-full border border-slate-100 bg-slate-50 rounded-lg px-3 py-2 text-sm text-slate-500" />
            </FormRow>
          )}

          {/* Job title */}
          {jobData2.title && (
            <FormRow label={instructions.AssessmentPurpose || 'Assessment Purpose'}>
              <input type="text" disabled value={jobData2.title} className="w-full border border-slate-100 bg-slate-50 rounded-lg px-3 py-2 text-sm text-slate-500" />
            </FormRow>
          )}

          {/* End date */}
          <FormRow label={instructions.AssessmentEndDate || 'End Date'}>
            <input type="text" disabled value={formattedDate} className="w-full border border-slate-100 bg-slate-50 rounded-lg px-3 py-2 text-sm text-slate-500" />
          </FormRow>

          <div className="flex justify-end pt-2">
            {!expiration && (
              <button
                type="submit"
                disabled={isButtonDisabled || isNextButtonLoading || isButtonClicked}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed text-white px-10 py-3 rounded-xl font-semibold text-sm shadow-lg shadow-blue-600/25 hover:shadow-blue-600/40 transition-all active:scale-95 flex items-center gap-2"
              >
                {isNextButtonLoading ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Initializing…</>
                ) : (instructions.Next || 'Next')}
              </button>
            )}
          </div>
            </form>
          )}
        </div>
        <div className="mt-3.5 flex items-center justify-between gap-4">
          <button type="button" onClick={goToPreviousSetupStep} disabled={setupStep === 1} className="text-slate-500 text-sm md:text-base disabled:opacity-40 disabled:cursor-not-allowed">Back</button>
          {setupStep < 6 && <button type="button" onClick={goToNextSetupStep} disabled={!setupStepValid} className="rounded-[0.95rem] bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-white text-sm md:text-base font-semibold shadow-[0_14px_30px_rgba(59,130,246,0.22)] disabled:bg-slate-200 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed">Next</button>}
        </div>
      </div>
      {showFullscreenPrompt && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/45 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Fullscreen Required</h3>
            <p className="mt-2 text-sm text-slate-600">
              Please stay in fullscreen mode to continue this assessment setup.
            </p>
            <button
              type="button"
              onClick={enableFullscreenMode}
              className="mt-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg"
            >
              Return to Fullscreen
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Small reusable components ─────────────────────────────────

function SetupStepShell({ icon, iconTone, title, description, children }) {
  const toneClasses = {
    blue: 'bg-blue-50 border-blue-100',
    violet: 'bg-violet-50 border-violet-100',
    teal: 'bg-emerald-50 border-emerald-100',
    amber: 'bg-amber-50 border-amber-100',
    green: 'bg-emerald-50 border-emerald-100',
  }

  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <div className={`h-11 w-11 rounded-[0.9rem] border flex items-center justify-center mb-2.5 ${toneClasses[iconTone] || toneClasses.blue}`}>
        {icon}
      </div>
      <h2 className="text-base md:text-xl font-bold text-slate-900 leading-tight">{title}</h2>
      <p className="mt-1.5 max-w-2xl text-xs md:text-sm text-slate-500 leading-relaxed">{description}</p>
      <div className="w-full mt-3">{children}</div>
    </div>
  )
}

function SetupFeature({ icon, title, description }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="shrink-0">{icon}</div>
      <div className="text-left">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        <div className="text-xs md:text-sm text-slate-500">{description}</div>
      </div>
    </div>
  )
}

function MiniInfo({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2 text-left">
      <div className="text-xs uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-xs md:text-sm font-medium text-slate-700 break-words">{value}</div>
    </div>
  )
}

function ChecklistItem({ done, text }) {
  return (
    <div className="flex items-center gap-2.5 text-left">
      <div className={`h-6 w-6 rounded-full border-2 flex items-center justify-center ${done ? 'border-emerald-500 text-emerald-500' : 'border-slate-300 text-slate-300'}`}>
        <Check className="w-3.5 h-3.5" />
      </div>
      <span className="text-sm text-slate-700">{text}</span>
    </div>
  )
}

function SecureActionCard({ icon, title, subtitle, buttonLabel, disabled, completed, onClick }) {
  return (
    <div className={`rounded-[1rem] border px-3.5 py-3 bg-white shadow-sm flex items-center justify-between gap-3 ${disabled ? 'opacity-60' : ''}`}>
      <div className="flex items-center gap-3">
        <div>{icon}</div>
        <div className="text-left">
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          <div className={`text-xs ${completed ? 'text-emerald-600' : 'text-slate-400'}`}>{subtitle}</div>
        </div>
      </div>
      <button type="button" onClick={onClick} disabled={disabled} className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${completed ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-600 text-white'} disabled:bg-slate-200 disabled:text-slate-400`}>
        {buttonLabel}
      </button>
    </div>
  )
}

function TipCard({ text }) {
  return (
    <div className="rounded-[0.95rem] border border-slate-200 bg-white px-3.5 py-3 shadow-sm flex items-center gap-2.5 text-left">
      <div className="h-6 w-6 rounded-full border-2 border-emerald-500 text-emerald-500 flex items-center justify-center">
        <Check className="w-4 h-4" />
      </div>
      <div className="text-sm text-slate-700">{text}</div>
    </div>
  )
}

function StatusPill({ done, label }) {
  return (
    <div className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${done ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
      {label}
    </div>
  )
}

function InfoRow({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-slate-100 last:border-0">
      <img src={icon} alt="" className="w-5 h-5 object-contain opacity-60 shrink-0" />
      <span className="text-xs text-slate-400 w-32 shrink-0">{label}</span>
      <span className="text-sm font-medium text-slate-800 truncate">{value || '—'}</span>
    </div>
  )
}

function FormRow({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">{label}</label>
      {children}
    </div>
  )
}

function ConsentCheckbox({ id, checked, onChange, label, large = false }) {
  return (
    <label htmlFor={id} className={`flex items-start ${large ? 'gap-2.5' : 'gap-2'} cursor-pointer`}>
      <div className={`relative shrink-0 ${large ? 'mt-0.5' : 'mt-0.5'}`}>
        <input
          id={id} type="checkbox" checked={checked} onChange={onChange}
          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-400 cursor-pointer"
          style={{ appearance: 'none', WebkitAppearance: 'none', width: large ? 20 : 16, height: large ? 20 : 16, borderRadius: large ? 6 : 4, border: checked ? '2px solid #0c78e5' : '2px solid #d1d5db', backgroundColor: checked ? '#0c78e5' : '#fff' }}
        />
        {checked && (
          <svg width={large ? '11' : '9'} height={large ? '11' : '9'} viewBox="0 0 10 10" className={`absolute pointer-events-none ${large ? 'top-[4px] left-[4px]' : 'top-[3px] left-[3px]'}`}>
            <path d="M1.5 5L4 7.5L8.5 2" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
        )}
      </div>
      <span className={large ? 'text-xs md:text-sm leading-5 text-slate-800' : 'text-xs text-slate-600 leading-relaxed'}>{label}</span>
    </label>
  )
}

export default StepInstructionPage
