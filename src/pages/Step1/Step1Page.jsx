/**
 * Step1Page — first stop after the candidate opens their interview link.
 *
 * Flow: fetches assessment_result, then assessment data, then redirects to
 *       /stepInstruction/:user_id/:video_token (matching original behaviour).
 *
 * ─────────────────────────────────────────────────────────────
 * FILES TO COPY FROM OLD REPO → NEW REPO
 * ─────────────────────────────────────────────────────────────
 * OLD REPO PATH                                     NEW REPO PATH
 * src/hooks/useCustomHook.js          →  src/hooks/useCustomHook.js
 * src/hooks/GlobalContext.js          →  src/hooks/GlobalContext.js
 * src/config/baseUrls.js              →  src/config/baseUrls.js
 * src/components/errorhandling.js     →  src/components/errorhandling.js
 * ─────────────────────────────────────────────────────────────
 */

import React, { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

// ── Imports from old repo (copy files to the same paths) ──────
import { GlobalState }          from '../../hooks/GlobalContext'          // OLD: src/hooks/GlobalContext.js
import { useAxiosAPIcall }      from '../../hooks/useCustomHook'          // OLD: src/hooks/useCustomHook.js
import { handleApiError }       from '../../components/errorhandling'     // OLD: src/components/errorhandling.js
import apiConfig                from '../../config/baseUrls'              // OLD: src/config/baseUrls.js

// ─────────────────────────────────────────────────────────────

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const Step1Page = () => {
  const { setMinutes } = GlobalState()
  const navigate = useNavigate()
  const params = useParams()
  const { apiCallRequestWithoutToken } = useAxiosAPIcall()

  // ── Extract user_id / video_token, handling the /2mgs/ variant ──
  const { video_token: videoTokenParam, user_id: userIDParam } = params
  const pathSegments = window.location.pathname.split('/').filter(s => s !== '')
  const step1Index   = pathSegments.findIndex(s => s.toLowerCase() === 'step1')
  const has2mgs      = step1Index !== -1 && pathSegments[step1Index + 1] === '2mgs'

  const userID     = has2mgs ? (pathSegments[step1Index + 2] || userIDParam) : (userIDParam  || '')
  const videoToken = has2mgs ? (pathSegments[step1Index + 3] || videoTokenParam) : (videoTokenParam || '')

  const [isLoading,         setIsLoading]         = useState(true)
  const [expiration,        setExpiration]         = useState(false)

  useEffect(() => {
    // Persist 2mgs flag for downstream pages
    const path = window.location.pathname.toLowerCase()
    if (path.includes('/2mgs/')) {
      localStorage.setItem('has2mgsFlag', 'true')
    } else {
      localStorage.removeItem('has2mgsFlag')
    }
    localStorage.setItem('hash', window.location.hash)

    setIsLoading(true)

    // ── Step 1: read assessment_result ───────────────────────
    apiCallRequestWithoutToken(
      {
        url: `${apiConfig.base_url_candidate_pov}/read/assessment_result?user_id=${userID}&video_token=${videoToken}`,
        method: 'get',
        payloadData: '',
      },
      (response) => {
        const assessmentData    = response.data.assessment_result_data
        const assessmentResultId = response.data.assessment_result_id
        const { reference_no, name, video_token: vt, assessment_id } = assessmentData

        // ── Step 2: read assessment ───────────────────────────
        apiCallRequestWithoutToken(
          {
            url: `${apiConfig.base_url_candidate_pov}/read/assessment?assessment_id=${assessment_id}&user_id=${userID}&video_token=${videoToken}`,
            method: 'get',
            payloadData: '',
          },
          (response2) => {
            const assessmentData2 = response2.data.assessment_data

            // Always set timer if present
            if (assessmentData2.hasOwnProperty('required_time')) {
              setMinutes(assessmentData2.required_time !== '' ? assessmentData2.required_time : '')
            }

            // Redirect to stepInstruction (with or without 2mgs prefix)
            const has2mgsFlag = localStorage.getItem('has2mgsFlag') === 'true'
            const pathPrefix  = has2mgsFlag ? '/2mgs' : ''

            navigate(`/stepInstruction${pathPrefix}/${userID}/${videoToken}`, {
              state: {
                reference_no,
                name,
                user_id:              userID,
                videoToken,
                switch_skills:        assessmentData2.switchNavigate,
                assessment_id,
                video_id:             videoToken,
                assessment_result_id: assessmentResultId,
              },
            })
          },
          (error) => {
            setIsLoading(false)
            handleApiError(error?.data ?? error)
          },
        )
      },
      (error) => {
        setIsLoading(false)
        if (error?.message) {
          setExpiration(true)
        } else {
          alert('Something went wrong! Please try again later.')
        }
      },
    )
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── UI ─────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
      {isLoading && !expiration && (
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
          <p className="text-slate-500 text-sm font-medium">Loading your interview…</p>
        </div>
      )}

      {expiration && (
        <div className="bg-white rounded-2xl shadow-xl p-10 max-w-md text-center border border-slate-100">
          <div className="text-5xl mb-4">⏰</div>
          <h2 className="text-xl font-bold text-red-600 mb-2">Link Expired</h2>
          <p className="text-slate-500 text-sm">
            This interview link has expired or is no longer valid.<br />
            Please contact <a href="mailto:support@edmyst.com" className="text-blue-600 hover:underline">support@edmyst.com</a> for assistance.
          </p>
        </div>
      )}
    </div>
  )
}

export default Step1Page
