import Icon from "@/components/Icons";

type Props = {
  copied: boolean;
  onCopyMarkdown: () => void;
  onDownloadICS: () => void;
  onDownloadJSON: () => void;
  onPrint: () => void;
};

/** The four ways to take a finished plan out of the app. */
export default function ExportActions({ copied, onCopyMarkdown, onDownloadICS, onDownloadJSON, onPrint }: Props) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Export the plan">
      <button type="button" onClick={onCopyMarkdown} className="btn btn-secondary btn-sm">
        <Icon name={copied ? "check" : "copy"} className="h-3.5 w-3.5" />
        <span aria-live="polite">{copied ? "Copied" : "Markdown"}</span>
      </button>
      <button type="button" onClick={onDownloadICS} className="btn btn-secondary btn-sm" aria-label="Download calendar file (.ics)">
        <Icon name="calendar" className="h-3.5 w-3.5" /> .ics
      </button>
      <button type="button" onClick={onDownloadJSON} className="btn btn-secondary btn-sm" aria-label="Download JSON">
        <Icon name="code" className="h-3.5 w-3.5" /> JSON
      </button>
      <button type="button" onClick={onPrint} className="btn btn-primary btn-sm">
        <Icon name="print" className="h-3.5 w-3.5" /> Print / PDF
      </button>
    </div>
  );
}
