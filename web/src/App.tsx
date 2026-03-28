import { Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ChatPage } from './pages/ChatPage';
import RagPage from './pages/RagPage';
import { LoginPage } from './pages/LoginPage';
import { ToolsPage } from './pages/ToolsPage';
import { PdfToolPage } from './pages/PdfToolPage';
import { PptxToolPage } from './pages/PptxToolPage';
import { MePage } from './pages/MePage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<ChatPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/rag" element={<RagPage />} />
        <Route path="/tools" element={<ToolsPage />} />
        <Route path="/tools/pdf" element={<PdfToolPage />} />
        <Route path="/tools/pptx" element={<PptxToolPage />} />
        <Route path="/me" element={<MePage />} />
      </Routes>
    </Layout>
  );
}
