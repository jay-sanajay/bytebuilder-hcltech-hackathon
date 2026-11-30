// Route table (User 1). Page files are owned by their workstreams; add pages there, not here.
import { Routes, Route } from 'react-router-dom';
import Landing from './pages/customer/Landing.jsx';
import Register from './pages/customer/Register.jsx';
import Consent from './pages/customer/Consent.jsx';
import Upload from './pages/customer/Upload.jsx';
import Status from './pages/customer/Status.jsx';
import ReviewQueue from './pages/reviewer/ReviewQueue.jsx';
import ReviewDetail from './pages/reviewer/ReviewDetail.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/apply" element={<Register />} />
      <Route path="/apply/:id/consent" element={<Consent />} />
      <Route path="/apply/:id/upload" element={<Upload />} />
      <Route path="/apply/:id/status" element={<Status />} />
      <Route path="/review" element={<ReviewQueue />} />
      <Route path="/review/:id" element={<ReviewDetail />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
