import { DocumentSkillPage } from './DocumentSkillPage';

export function PptxToolPage() {
  return (
    <DocumentSkillPage
      title="PPTX（skills/pptx）"
      skill="pptx"
      accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
      filePickLabel="选择 PPTX"
    />
  );
}
