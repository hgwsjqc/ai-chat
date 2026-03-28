import { DocumentSkillPage } from './DocumentSkillPage';

export function PdfToolPage() {
  return (
    <DocumentSkillPage
      title="PDF（skills/pdf）"
      skill="pdf"
      accept=".pdf,application/pdf"
      filePickLabel="选择 PDF"
    />
  );
}
