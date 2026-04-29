export default function Spinner({ tip = '' }) {
  return (
    <div className="fullscreen-spinner">
      <div className="flex flex-col items-center gap-3">
        <div className="spinner" />
        {tip && <p className="text-sm text-slate-500 font-medium">{tip}</p>}
      </div>
    </div>
  )
}
