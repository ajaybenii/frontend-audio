import { Routes, Route } from 'react-router-dom'
import Step1Page from './pages/Step1/Step1Page'
import StepInstructionPage from './pages/StepInstruction/StepInstructionPage'
import StepAssessmentPage from './pages/StepAssessment/StepAssessmentPage'

/**
 * Route structure — mirrors original Amplify app exactly.
 *
 * Candidate entry link:
 *   https://your-domain.com/Step1/<user_id>/<video_token>
 *   e.g. https://dev.d2843rwc3k0oj0.amplifyapp.com/Step1/7d3e5caa-f164-44e6-a22c-55e483717a08/019d6396-5e09-702c-913e-def94a9e6122
 */
export default function App() {
  return (
    <Routes>
      {/* ── Standard routes ── */}
      <Route path="/Step1/:user_id/:video_token"            element={<Step1Page />} />
      <Route path="/stepInstruction/:user_id/:video_token"  element={<StepInstructionPage />} />
      <Route path="/stepAssessment/:user_id/:video_token"   element={<StepAssessmentPage />} />

      {/* ── 2mgs variant routes ── */}
      <Route path="/Step1/2mgs/:user_id/:video_token"            element={<Step1Page />} />
      <Route path="/stepInstruction/2mgs/:user_id/:video_token"  element={<StepInstructionPage />} />
      <Route path="/stepAssessment/2mgs/:user_id/:video_token"   element={<StepAssessmentPage />} />

      {/* ── Fallback ── */}
      <Route path="*" element={<InvalidLink />} />
    </Routes>
  )
}

function InvalidLink() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-4 p-6 text-center">
      <div className="text-5xl">🔗</div>
      <h1 className="text-2xl font-bold text-slate-800">Invalid Link</h1>
      <p className="text-slate-500 text-sm max-w-sm">
        This interview link appears to be invalid or expired.<br />
        Please check the link you received and try again.
      </p>
    </div>
  )
}
