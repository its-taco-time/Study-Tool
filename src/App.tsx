import { HashRouter, Route, Routes } from 'react-router'
import type { Library } from '@/content/library'
import { LibraryContext } from '@/content/useLibrary'
import type { LearnerStore } from '@/storage/learnerStore'
import { LearnerStoreContext } from '@/storage/useLearnerStore'
import { CertificationsScreen } from '@/screens/CertificationsScreen'
import { CertificationScreen } from '@/screens/CertificationScreen'
import { ExamScreen } from '@/screens/ExamScreen'
import { DomainScreen } from '@/screens/DomainScreen'
import { MockExamScreen } from '@/screens/MockExamScreen'
import { PastMockExamScreen } from '@/screens/PastMockExamScreen'
import { NotFoundScreen } from '@/screens/NotFoundScreen'
import { PracticeScreen } from '@/screens/PracticeScreen'
import type { AppUpdate } from '@/pwa/appUpdate'
import { UpdatePrompt } from '@/pwa/UpdatePrompt'
import { ReportsScreen } from '@/screens/ReportsScreen'
import { ResumeMockExamOffer } from '@/screens/ResumeMockExamOffer'
import { ResumePracticeOffer } from '@/screens/ResumePracticeOffer'
import { ThemePicker } from '@/theme/ThemePicker'
import { useTheme } from '@/theme/useTheme'

// Hash routing works on GitHub Pages and offline without server rewrites.
export function App({ library, store, update }: { library: Library; store: LearnerStore; update?: AppUpdate }) {
  const [theme, setTheme] = useTheme()
  return (
    <LibraryContext value={library}>
      <LearnerStoreContext value={store}>
        <HashRouter>
          <div className="min-h-svh bg-background text-foreground">
            <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4 sm:p-6">
              <ResumePracticeOffer />
              <ResumeMockExamOffer />
              <Routes>
                <Route
                  index
                  element={
                    <>
                      <CertificationsScreen />
                      <ThemePicker theme={theme} onChange={setTheme} />
                    </>
                  }
                />
                <Route path="reports" element={<ReportsScreen />} />
                <Route path=":certificationId" element={<CertificationScreen />} />
                <Route path=":certificationId/:examCode" element={<ExamScreen />} />
                <Route path=":certificationId/:examCode/practice" element={<PracticeScreen />} />
                <Route path=":certificationId/:examCode/mock-exam" element={<MockExamScreen />} />
                <Route path=":certificationId/:examCode/mock-exam/:mockExamId" element={<PastMockExamScreen />} />
                <Route path=":certificationId/:examCode/:domainNumber" element={<DomainScreen />} />
                <Route path="*" element={<NotFoundScreen />} />
              </Routes>
            </main>
            {update && <UpdatePrompt update={update} />}
          </div>
        </HashRouter>
      </LearnerStoreContext>
    </LibraryContext>
  )
}
