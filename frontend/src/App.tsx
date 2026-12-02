import { lazy, Suspense } from 'react'
import { Route, Routes, Navigate } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { PublicShell } from './components/layout/PublicShell'
import { LoadingState } from './components/ui/States'

const LandingPage = lazy(() => import('./pages/LandingPage').then((module) => ({ default: module.LandingPage })))
const AboutPage = lazy(() => import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })))
const MethodologyPage = lazy(() => import('./pages/MethodologyPage').then((module) => ({ default: module.MethodologyPage })))
const DemoPage = lazy(() => import('./pages/DemoPage').then((module) => ({ default: module.DemoPage })))
const OverviewPage = lazy(() => import('./pages/OverviewPage').then((module) => ({ default: module.OverviewPage })))
const AssessmentPage = lazy(() => import('./pages/AssessmentPage').then((module) => ({ default: module.AssessmentPage })))
const BatchAssessmentPage = lazy(() => import('./pages/BatchAssessmentPage').then((module) => ({ default: module.BatchAssessmentPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((module) => ({ default: module.HistoryPage })))
const InsightsPage = lazy(() => import('./pages/InsightsPage').then((module) => ({ default: module.InsightsPage })))
const SystemPage = lazy(() => import('./pages/SystemPage').then((module) => ({ default: module.SystemPage })))

export default function App() {
  return (
    <Suspense fallback={<LoadingState label="Opening workspace section" />}>
      <Routes>
        <Route element={<PublicShell />}>
          <Route index element={<LandingPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="methodology" element={<MethodologyPage />} />
          <Route path="demo" element={<DemoPage />} />
        </Route>
        <Route path="/workspace" element={<AppShell />}>
          <Route index element={<OverviewPage />} />
          <Route path="overview" element={<OverviewPage />} />
          <Route path="assessments/new" element={<AssessmentPage />} />
          <Route path="assessments/batch" element={<BatchAssessmentPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="insights" element={<InsightsPage />} />
          <Route path="system" element={<SystemPage />} />
        </Route>
        <Route path="/assessments/new" element={<Navigate to="/workspace/assessments/new" replace />} />
        <Route path="/assessments/batch" element={<Navigate to="/workspace/assessments/batch" replace />} />
        <Route path="/history" element={<Navigate to="/workspace/history" replace />} />
        <Route path="/insights" element={<Navigate to="/workspace/insights" replace />} />
        <Route path="/system" element={<Navigate to="/workspace/system" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
