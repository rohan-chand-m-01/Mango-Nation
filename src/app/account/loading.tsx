import "@/components/operations/operations.css";

export default function AccountLoading(){
  return <main id="main-content" className="ops-page account-loading" aria-busy="true">
    <span className="sr-only" role="status">Loading your account…</span>
    <div className="account-loading-panel" aria-hidden="true">
      <div className="account-loading-line short"/>
      <div className="account-loading-line title"/>
      <div className="account-loading-line"/>
      <div className="account-loading-line"/>
    </div>
  </main>;
}
