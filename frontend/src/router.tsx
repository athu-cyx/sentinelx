import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import App from './App'

export default function AppRouter() {
  return <BrowserRouter><Routes>
    <Route path="/" element={<Navigate to="/dashboard" replace/>}/>
    <Route element={<App/>}>
      {['dashboard','security-events','incidents','threat-analytics','threat-intelligence','ai-copilot','ml-detection','reports','integrations','super-admin','settings'].map(path=><Route key={path} path={path} element={null}/>)}
    </Route>
    <Route path="*" element={<Navigate to="/dashboard" replace/>}/>
  </Routes></BrowserRouter>
}
