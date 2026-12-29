export default function LoadingSpinner() {
  return (
    <div role="status" aria-live="polite" className="loadingSpinnerWrapper">
      <span className="visuallyHidden">Loading...</span>
      <div aria-hidden="true" className="loadingSpinner" />
    </div>
  );
}
