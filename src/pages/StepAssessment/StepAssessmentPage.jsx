/**
 * StepAssessmentPage — entry point for the AI interview session.
 *
 * This is a SIMPLIFIED version of the original StepAssessment (stepAssessment.js).
 * It drops SurveyJS, WritingComponent, TypingComponent, etc. because this repo
 * is dedicated to the AI audio interview only (conversation_skills).
 *
 * Flow:
 *   1. Check if assessment is still valid (not expired/completed).
 *   2. Call create/conversations to get the Gemini/Tavus conversation context.
 *   3. Render ConversationalInterview (our own audio UI — no iframe).
 *   4. On interview complete → persist transcript + mark assessment done.
 *
 * ─────────────────────────────────────────────────────────────
 * FILES TO COPY FROM OLD REPO → NEW REPO
 * ─────────────────────────────────────────────────────────────
 * src/hooks/useCustomHook.js          →  src/hooks/useCustomHook.js
 * src/hooks/GlobalContext.js          →  src/hooks/GlobalContext.js
 * src/config/baseUrls.js              →  src/config/baseUrls.js
 * src/components/errorhandling.js     →  src/components/errorhandling.js
 * src/assets/Images/login_finish_desktop.png   → src/assets/images/
 * src/assets/Images/computer_background_img2.png → src/assets/images/
 * src/assets/Images/Success_message.gif  → src/assets/images/
 * ─────────────────────────────────────────────────────────────
 */

import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

// ── Old-repo imports ──────────────────────────────────────────
import { useAxiosAPIcall }  from '../../hooks/useCustomHook'
import { handleApiError }   from '../../components/errorhandling'
import apiConfig            from '../../config/baseUrls'

// Image assets — copy from old repo to src/assets/images/
import successGif           from '../../assets/images/Success_message.gif'
import bgDesktop            from '../../assets/images/login_finish_desktop.png'
import bgMobile             from '../../assets/images/computer_background_img2.png'
// ─────────────────────────────────────────────────────────────

// ── Our own audio interview UI (no iframe needed) ─────────────
import ConversationalInterview from '../../components/ConversationalInterview/ConversationalInterview'

/** Enterprise → useCase mapping (mirrors converseComponent.js) */
const ENTERPRISE_USE_CASE = {
  'ae635f4a-a078-4f00-85e1-82f21a95de45': 'ai_interview_us',
  'fc0b6eaa-0ba9-4694-94f5-0993558b78f9': 'ai_interview_apollo',
  '11d973b1-5505-4239-a86e-d4685c37cdc0': 'ai_interview_italy',
}

function getUseCase(enterpriseIdFromUrl) {
  const id = typeof enterpriseIdFromUrl === 'string'
    ? enterpriseIdFromUrl.trim().replace(/^"|"$/g, '').toLowerCase()
    : ''
  return ENTERPRISE_USE_CASE[id] || 'ai_interview'
}

const StepAssessmentPage = () => {
  const { apiCallRequestWithoutToken } = useAxiosAPIcall()
  const location   = useLocation()
  const navigate   = useNavigate()
  const params     = useParams()

  // ── Extract user_id / video_token with 2mgs support ──────
  const { video_token: videoTokenParam, user_id: userIDParam } = params
  const pathSegments      = window.location.pathname.split('/').filter(s => s !== '')
  const stepAssessIndex   = pathSegments.findIndex(s => s.toLowerCase() === 'stepassessment')
  const has2mgs           = stepAssessIndex !== -1 && pathSegments[stepAssessIndex + 1] === '2mgs'
  const userID            = has2mgs ? (pathSegments[stepAssessIndex + 2] || userIDParam) : (userIDParam || '')
  const videoToken        = has2mgs ? (pathSegments[stepAssessIndex + 3] || videoTokenParam) : (videoTokenParam || '')

  // ── State from navigate (stepInstruction passes all of this) ─
  const stateUserID            = location?.state?.userID            || userID
  const stateVideoToken        = location?.state?.videoToken        || videoToken
  const name                   = location?.state?.name             || ''
  const assessment_result_id   = location?.state?.assessment_result_id || ''
  const assessmentid           = location?.state?.assessmentid || location?.state?.assessment_id || ''
  const interviewUsecase       = location?.state?.interviewUsecase || 'ai_interview'
  const jobData2               = location?.state?.jobData2 || {}
  const resolvedAssessmentId   = assessmentid || jobData2?.assessment_id || ''

  // Use case from URL (enterprise ID is first param in Amplify URL pattern)
  const useCase = getUseCase(stateUserID)

  // ── Component state ───────────────────────────────────────
  const [checkingStatus,       setCheckingStatus]       = useState(true)
  const [isAssessmentExpired,  setIsAssessmentExpired]  = useState(false)
  const [isSurveyCompleted,    setIsSurveyCompleted]    = useState(false)
  const [hasJoinedInterview,   setHasJoinedInterview]   = useState(false)
  const [isDesktop,            setIsDesktop]            = useState(window.innerWidth > 768)
  const [countdown,            setCountdown]            = useState(5)

  const isSurveyCompletedRef = useRef(false)

  useEffect(() => { isSurveyCompletedRef.current = isSurveyCompleted }, [isSurveyCompleted])
  useEffect(() => {
    const h = () => setIsDesktop(window.innerWidth > 768)
    window.addEventListener('resize', h)
    return () => window.removeEventListener('resize', h)
  }, [])

  // ── Mark expired helper ───────────────────────────────────
  const markExpired = useCallback(() => {
    if (stateUserID && stateVideoToken) {
      localStorage.setItem('assessmentExpiredOrCompleted', JSON.stringify({ userId: stateUserID, token: stateVideoToken, timestamp: Date.now() }))
      window.history.replaceState(null, '', window.location.href)
      window.history.pushState(null, '', window.location.href)
    }
  }, [stateUserID, stateVideoToken])

  // ── Check assessment status on mount ─────────────────────
  useEffect(() => {
    // Already marked locally
    const expiredRaw = localStorage.getItem('assessmentExpiredOrCompleted')
    if (expiredRaw) {
      try {
        const d = JSON.parse(expiredRaw)
        if (d.userId === stateUserID && d.token === stateVideoToken) {
          setIsAssessmentExpired(true); setCheckingStatus(false); return
        }
      } catch (_) {}
    }

    const uid   = stateUserID   || userID
    const token = stateVideoToken || videoToken
    if (!uid || !token) { setIsAssessmentExpired(true); setCheckingStatus(false); return }

    apiCallRequestWithoutToken(
      { url: `${apiConfig.base_url_candidate_pov}/read/assessment_result?user_id=${uid}&video_token=${token}`, method: 'get', payloadData: '' },
      (response) => {
        const d = response?.data?.assessment_result_data
        const alreadyDone =
          d?.assessment_completed === true || d?.assessment_submitted === true ||
          d?.is_submitted === true || d?.video_token_expired === true ||
          d?.assessment_status === 'Completed' || d?.assessment_status === 'Timeout' ||
          d?.assessment_status === 'Submitted' || response?.data?.message?.toLowerCase()?.includes('expired')
        if (alreadyDone) { markExpired(); setIsAssessmentExpired(true); setCheckingStatus(false); return }
        const timeLeft = d?.time_left_for_assessment
        if (typeof timeLeft === 'number' && timeLeft <= 0) { markExpired(); setIsAssessmentExpired(true); setCheckingStatus(false); return }
        setCheckingStatus(false)
      },
      (error) => {
        const msg = (error?.message || error?.data?.message || '').toLowerCase()
        if (msg.includes('expired') || msg.includes('completed') || msg.includes('submitted') || msg.includes('not found')) {
          setIsAssessmentExpired(true); markExpired()
        }
        setCheckingStatus(false)
      },
    )
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Back-navigation lock when completed
  useEffect(() => {
    if (!isSurveyCompleted) return
    window.history.pushState(null, '', window.location.href)
    const h = (e) => { e.preventDefault(); window.history.pushState(null, '', window.location.href) }
    window.addEventListener('popstate', h)
    return () => window.removeEventListener('popstate', h)
  }, [isSurveyCompleted])

  // ── Persist transcript to backend ────────────────────────
  const persistTranscript = useCallback((transcript, onDone) => {
    if (!assessment_result_id || !stateUserID || !stateVideoToken || !Array.isArray(transcript) || transcript.length === 0) {
      onDone?.(); return
    }
    const cleaned = transcript
      .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: String(m.content ?? m.text ?? '').trim() }))
      .filter(m => m.content.length > 0)
    if (!cleaned.length) { onDone?.(); return }

    const payload = {
      converse_data: {
        custom_player: true,
        interview_mode: 'audio',
        application: { transcription_ready: { properties: { transcript: cleaned } } },
      },
    }
    apiCallRequestWithoutToken(
      { url: `${apiConfig.base_url_candidate_pov}/update/update_assessment_result?assessment_result_id=${assessment_result_id}&user_id=${stateUserID}&video_token=${stateVideoToken}`, method: 'post', payloadData: JSON.stringify(payload) },
      () => { console.info('[EdyAudioInterview] transcript persisted'); onDone?.() },
      () => { console.error('[EdyAudioInterview] transcript persist failed'); onDone?.() },
    )
  }, [assessment_result_id, stateUserID, stateVideoToken, apiCallRequestWithoutToken])

  // ── Mark assessment complete in backend ───────────────────
  const notifyComplete = useCallback(() => {
    if (!assessment_result_id || !stateUserID || !stateVideoToken) return
    const completion_date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: '2-digit' })
    apiCallRequestWithoutToken(
      {
        url: `${apiConfig.base_url_candidate_pov}/update/assessment_result?assessment_result_id=${assessment_result_id}&user_id=${stateUserID}&video_token=${stateVideoToken}`,
        method: 'post',
        payloadData: JSON.stringify({
          acknowledge_assessment_completion: true,
          assessment_completed: true,
          assessment_submitted: true,
          completion_date,
          assessment_step: 'success_screen',
          assessment_status: 'Completed',
          video_processing_details: { status: 'processing' },
          vapi_call_status: 'end',
        }),
      },
      () => { console.info('[EdyAudioInterview] assessment marked complete') },
      (err) => { console.error('[EdyAudioInterview] completion notify failed', err) },
    )
    markExpired()
  }, [assessment_result_id, stateUserID, stateVideoToken, apiCallRequestWithoutToken, markExpired])

  // ── Called by ConversationalInterview when interview ends ─
  const handleInterviewComplete = useCallback((transcript) => {
    if (isSurveyCompletedRef.current) return
    isSurveyCompletedRef.current = true
    setHasJoinedInterview(true)
    persistTranscript(transcript, notifyComplete)
    setIsSurveyCompleted(true)
    // Also fire postMessage for any parent frame listening
    window.parent?.postMessage({ type: 'EDY_AUDIO_INTERVIEW_COMPLETE', source: 'edmyst-audio-interview', transcript }, '*')
  }, [persistTranscript, notifyComplete])

  // Redirect countdown after success
  useEffect(() => {
    if (!isSurveyCompleted || !jobData2?.redirect_url) return
    const t = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { clearInterval(t); window.location.assign(jobData2.redirect_url) }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [isSurveyCompleted, jobData2?.redirect_url])

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────

  // Still checking
  if (checkingStatus) {
    return (
      <div className="fullscreen-spinner">
        <div className="flex flex-col items-center gap-3">
          <div className="spinner" />
          <p className="text-sm text-slate-500 font-medium">Preparing your interview…</p>
        </div>
      </div>
    )
  }

  // Expired / already submitted
  if (isAssessmentExpired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 p-6">
        <div className="bg-white rounded-xl shadow-xl p-7 max-w-sm text-center border border-slate-100">
          <div className="text-5xl mb-4">⏰</div>
          <h2 className="text-lg font-bold text-red-600 mb-2">Session Unavailable</h2>
          <p className="text-slate-500 text-sm">
            This interview link has already been used or has expired.<br />
            Contact <a href="mailto:support@edmyst.com" className="text-blue-600 hover:underline">support@edmyst.com</a>.
          </p>
        </div>
      </div>
    )
  }

  // ── Success screen (after interview ends) ─────────────────
  if (isSurveyCompleted) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{
          backgroundImage: isDesktop ? `url(${bgDesktop})` : `url(${bgMobile})`,
          backgroundSize: '100% 100%',
          backgroundPosition: 'center top',
          backgroundRepeat: 'no-repeat',
        }}
      >
        <div className="bg-white/90 backdrop-blur rounded-xl shadow-2xl p-7 max-w-md w-[90%] text-center border border-white/80">
          {!hasJoinedInterview ? (
            <>
              <div className="flex justify-center mb-4">
                <svg width="100" height="100" viewBox="0 0 200 200">
                  <circle cx="100" cy="100" r="95" stroke="#ff4d4f" strokeWidth="4" fill="none" />
                  <path d="M60 100L90 130L140 70" stroke="#ff4d4f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-red-500 mb-2.5">SESSION TIMEOUT</h2>
              <p className="text-slate-500 text-sm">
                Your assessment expired because you did not join within the time limit.
                Contact <a href="mailto:support@edmyst.com" className="text-blue-600 hover:underline">support@edmyst.com</a>.
              </p>
            </>
          ) : (
            <>
              <img src={successGif} alt="Success" className="w-24 h-24 mx-auto mb-3 object-contain" />
              <h2 className="text-xl font-bold text-slate-900 mb-2.5">Interview Submitted!</h2>
              <p className="text-slate-500 text-sm mb-2">
                Thank you for completing the interview.<br />You may now close this window.
              </p>
              {jobData2?.redirect_url && (
                <p className="text-xs text-slate-400 mt-4">
                  Redirecting in <span className="font-bold text-blue-600">{countdown}</span> seconds…
                </p>
              )}
            </>
          )}
        </div>
      </div>
    )
  }

  // ── Active interview UI ───────────────────────────────────
  return (
    <ConversationalInterview
      userID={stateUserID}
      videoToken={stateVideoToken}
      name={name}
      assessmentId={resolvedAssessmentId}
      assessmentResultId={assessment_result_id}
      useCase={useCase}
      interviewUsecase={interviewUsecase}
      onComplete={handleInterviewComplete}
      setHasJoinedInterview={setHasJoinedInterview}
    />
  )
}

export default StepAssessmentPage
