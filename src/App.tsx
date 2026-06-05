/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Quiz } from './types';
import { onAuthStateChanged } from 'firebase/auth';
import Header from './components/Header';
import LandingPage from './components/LandingPage';
import QuizCreator from './components/QuizCreator';
import QuizResolver from './components/QuizResolver';
import UserProfile from './components/UserProfile';
import ShareModal from './components/ShareModal';
import OnboardingTour from './components/OnboardingTour';
import CosmicLogo from './components/CosmicLogo';
import { Sparkles, Edit, Compass, Info, XCircle, Award, Volume2, Globe, Bell, AlertTriangle, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, googleProvider } from './lib/firebase';
import { getQuizzes, saveUserProfile, deleteQuiz, getUserProfileStats, getRecentCompletions } from './lib/db';
import { playNotificationSound } from './lib/sound';
import { pushNotificationsManager, PushNotificationPayload } from './lib/pushNotifications';
import { translations } from './lib/i18n';
import { initAppOrigin } from './lib/origin';

export default function App() {
  const [userId, setUserId] = React.useState('');
  const [userName, setUserName] = React.useState('');
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [isUserPremium, setIsUserPremium] = React.useState(false);
  const [quizToEdit, setQuizToEdit] = React.useState<any | null>(null);

  // States for Forced Welcome-Login on Quiz
  const [authRedirectQuizId, setAuthRedirectQuizId] = React.useState<string | null>(null);
  const authRedirectQuizIdRef = React.useRef<string | null>(null);

  const [loginRedirectTab, _setLoginRedirectTab] = React.useState<'dashboard' | 'profile' | 'create' | null>(null);
  const loginRedirectTabRef = React.useRef<'dashboard' | 'profile' | 'create' | null>(null);
  const setLoginRedirectTab = (val: 'dashboard' | 'profile' | 'create' | null) => {
    loginRedirectTabRef.current = val;
    _setLoginRedirectTab(val);
  };

  // General tab navigation
  const [activeTab, setActiveTab] = React.useState<'dashboard' | 'profile' | 'create'>('dashboard');
  const [urlProfileId, setUrlProfileId] = React.useState<string | null>(null);
  const [activeQuizId, setActiveQuizId] = React.useState<string | null>(null);
  const [sharingQuiz, setSharingQuiz] = React.useState<{ id: string; title: string; description?: string } | null>(null);

  // Tour State
  const [showOnboarding, setShowOnboarding] = React.useState(false);
  const [popupBlocked, setPopupBlocked] = React.useState(false);

  const [quizzes, setQuizzes] = React.useState<Quiz[]>([]);
  const [isLoadingQuizzes, setIsLoadingQuizzes] = React.useState(true);
  const [darkMode, setDarkMode] = React.useState(() => localStorage.getItem('quiz_theme') === 'dark');
  const [colorTheme, setColorTheme] = React.useState(() => localStorage.getItem('quiz_color_theme') || 'indigo');

  // i18n & Push API properties setup
  const [lang, setLang] = React.useState<'ar' | 'en'>(() => {
    return (localStorage.getItem('quiz_language') as 'ar' | 'en') || 'ar';
  });
  const [activePush, setActivePush] = React.useState<PushNotificationPayload | null>(null);
  const [showPushBanner, setShowPushBanner] = React.useState(() => {
    const perm = pushNotificationsManager.getPermissionStatus();
    return perm !== 'granted' && localStorage.getItem('quiz_push_banner_dismissed') !== 'true';
  });

  React.useEffect(() => {
    localStorage.setItem('quiz_language', lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  React.useEffect(() => {
    const handleNotification = (payload: PushNotificationPayload) => {
      setActivePush(payload);
      setTimeout(() => {
        setActivePush((curr) => curr?.id === payload.id ? null : curr);
      }, 7000);
    };
    pushNotificationsManager.subscribe('app-root', handleNotification);
    return () => pushNotificationsManager.unsubscribe('app-root');
  }, []);


  // Bright cheerful theme presets helper configurations & syncing
  React.useEffect(() => {
    const list = [
      { id: 'indigo', primary: '#4f46e5', primaryHover: '#4338ca', primaryLight: '#f0f2ff', primaryDark: '#1e1b4b', gradientFrom: '#4f46e5', gradientTo: '#8b5cf6' },
      { id: 'emerald', primary: '#0d9488', primaryHover: '#0f766e', primaryLight: '#f0fdfa', primaryDark: '#115e59', gradientFrom: '#0d9488', gradientTo: '#10b981' },
      { id: 'sunset', primary: '#e11d48', primaryHover: '#be123c', primaryLight: '#fff1f2', primaryDark: '#881337', gradientFrom: '#e11d48', gradientTo: '#f97316' },
      { id: 'sky', primary: '#0284c7', primaryHover: '#0369a1', primaryLight: '#f0f9ff', primaryDark: '#0c4a6e', gradientFrom: '#0284c7', gradientTo: '#06b6d4' },
      { id: 'honey', primary: '#d97706', primaryHover: '#b45309', primaryLight: '#fef3c7', primaryDark: '#78350f', gradientFrom: '#d97706', gradientTo: '#f59e0b' }
    ];
    const selected = list.find(t => t.id === colorTheme) || list[0];
    localStorage.setItem('quiz_color_theme', colorTheme);

    const root = document.documentElement;
    root.style.setProperty('--theme-primary', selected.primary);
    root.style.setProperty('--theme-primary-hover', selected.primaryHover);
    root.style.setProperty('--theme-primary-light', selected.primaryLight);
    root.style.setProperty('--theme-primary-dark', selected.primaryDark);
    root.style.setProperty('--theme-gradient-from', selected.gradientFrom);
    root.style.setProperty('--theme-gradient-to', selected.gradientTo);
  }, [colorTheme]);

  // Trigger Onboarding for new users on mount
  React.useEffect(() => {
    const tourShown = localStorage.getItem('quiz_onboarding_shown');
    if (!tourShown) {
      // Small delay on mount for transition smoothness
      const timer = setTimeout(() => setShowOnboarding(true), 1200);
      return () => clearTimeout(timer);
    }
  }, []);

  // Sync Google Auth State changes
  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user: any) => {
      if (user && !user.isAnonymous) {
        // Authenticated Google user
        const finalName = user.displayName || user.email?.split('@')[0] || 'طالب متميز';

        setUserId(user.uid);
        setUserName(finalName);
        setUserEmail(user.email || null);
        localStorage.setItem('quiz_userId', user.uid);
        localStorage.setItem('quiz_userName', finalName);

        // Success logged in chime sound
        playNotificationSound('chime');

        // Check if there was a quiz click waiting for login
        const pendingQuizId = authRedirectQuizIdRef.current;
        if (pendingQuizId && pendingQuizId !== 'login-trigger') {
          authRedirectQuizIdRef.current = null;
          setAuthRedirectQuizId(null);
          setActiveQuizId(pendingQuizId);
          window.history.pushState(null, '', `/quiz/${pendingQuizId}`);
        } else if (pendingQuizId === 'login-trigger') {
          authRedirectQuizIdRef.current = null;
          setAuthRedirectQuizId(null);
        }

        // Check if there was a tab switch waiting for login
        const pendingTab = loginRedirectTabRef.current;
        if (pendingTab) {
          loginRedirectTabRef.current = null;
          _setLoginRedirectTab(null);
          setActiveTab(pendingTab);
          if (pendingTab === 'profile') {
            setUrlProfileId(user.uid);
            window.history.pushState(null, '', `/profile/${user.uid}`);
          } else {
            setUrlProfileId(null);
            window.history.pushState(null, '', '/');
          }
        }

        // Sync profile into Firestore 'users' collection
        try {
          await saveUserProfile(user.uid, finalName, user.photoURL || undefined, user.email || undefined);
          const stats = await getUserProfileStats(user.uid);
          if (stats) {
            setIsUserPremium(!!stats.isPremium);
          }
        } catch (e) {
          console.error("Error setting user profile: ", e);
        }
      } else {
        setIsUserPremium(false);
        // Guest user fallback - Keep anonymous state for lists browsing smoothly but do not prompt with welcome wizard
        let storedUserId = localStorage.getItem('quiz_userId');
        if (!storedUserId || storedUserId.startsWith('user-')) {
          if (!storedUserId) {
            storedUserId = 'user-' + Math.random().toString(36).substring(2, 11);
            localStorage.setItem('quiz_userId', storedUserId);
          }
          setUserId(storedUserId);
          setUserName(localStorage.getItem('quiz_userName') || 'طالب زائر');
          setUserEmail(null);
        } else {
          // Reset session safely
          const guestId = 'user-' + Math.random().toString(36).substring(2, 11);
          localStorage.setItem('quiz_userId', guestId);
          setUserId(guestId);
          setUserName('طالب زائر');
          setUserEmail(null);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Initialize Account and check URL routes on start
  React.useEffect(() => {
    // 0. Fetch real external public URL origin for sharing purposes
    initAppOrigin();

    // 1. Theme configuration fallback lock
    const isDark = localStorage.getItem('quiz_theme') === 'dark';
    setDarkMode(isDark);

    // 2. Direct Shared Link check with auth-security wrapper
    const checkDirectUrlRoute = async () => {
      const path = window.location.pathname;
      const quizMatch = path.match(/^\/quiz\/([^\/]+)/);
      if (quizMatch && quizMatch[1]) {
        // Start and resolve the quiz immediately for instant direct-link sharing
        setActiveQuizId(quizMatch[1]);
        authRedirectQuizIdRef.current = quizMatch[1];
      }

      const profileMatch = path.match(/^\/profile\/([^\/]+)/);
      if (profileMatch && profileMatch[1]) {
        setActiveTab('profile');
        setUrlProfileId(profileMatch[1]);
      }
    };

    checkDirectUrlRoute();

    // 3. Fetch Quizzes straight from database
    fetchQuizzesList();

    // Listen to popstate changes
    const handlePopState = () => {
      const currentPath = window.location.pathname;
      const qMatch = currentPath.match(/^\/quiz\/([^\/]+)/);
      if (qMatch && qMatch[1]) {
        const isGuest = !auth.currentUser || auth.currentUser.isAnonymous || !auth.currentUser.email;
        if (isGuest) {
          authRedirectQuizIdRef.current = qMatch[1];
          setAuthRedirectQuizId(qMatch[1]);
        } else {
          setActiveQuizId(qMatch[1]);
        }
      } else {
        setActiveQuizId(null);
        const pMatch = currentPath.match(/^\/profile\/([^\/]+)/);
        if (pMatch && pMatch[1]) {
          setUrlProfileId(pMatch[1]);
          setActiveTab('profile');
        } else {
          setUrlProfileId(null);
          setActiveTab('dashboard');
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sync dark theme document variables
  React.useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('quiz_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('quiz_theme', 'light');
    }
  }, [darkMode]);

  // Fetch quizzes list from Firestore
  const fetchQuizzesList = async () => {
    setIsLoadingQuizzes(true);
    try {
      const data = await getQuizzes();
      setQuizzes(data);
    } catch (e) {
      console.error('Error fetching quizzes:', e);
    } finally {
      setIsLoadingQuizzes(false);
    }
  };

  // Google Sign-In with popup
  const handleGoogleLogin = async () => {
    const { signInWithPopup } = await import('firebase/auth');
    try {
      setPopupBlocked(false);
      await signInWithPopup(auth, googleProvider);
    } catch (e: any) {
      console.error('Google Sign In Error:', e);
      if (
        e.code === 'auth/popup-blocked' ||
        e.code === 'auth/cancelled-popup-request' ||
        (e.message && (
          e.message.indexOf('popup-blocked') !== -1 ||
          e.message.indexOf('popup_blocked') !== -1 ||
          e.message.indexOf('Popup blocked') !== -1 ||
          e.message.indexOf('auth/popup-blocked') !== -1
        ))
      ) {
        setPopupBlocked(true);
      } else if (e.code !== 'auth/popup-closed-by-user') {
        alert(lang === 'ar' ? 'حدث خطأ أثناء تسجيل الدخول بواسطة جوجل: ' + e.message : 'An error occurred during Google sign in: ' + e.message);
      }
    }
  };

  // Google sign-out
  const handleGoogleLogout = async () => {
    const { signOut } = await import('firebase/auth');
    try {
      await signOut(auth);
      localStorage.removeItem('quiz_userId');
      localStorage.removeItem('quiz_userName');
      setUserId('');
      setUserEmail(null);
      setUserName('طالب زائر');
      playNotificationSound('delete');
      // Delay slightly for the sound to finish playing, then hard redirect / reload back to home/dashboard
      setTimeout(() => {
        window.location.href = '/';
      }, 400);
    } catch (e: any) {
      console.error('Google Sign Out Error:', e);
    }
  };

  // Switch tabs and handle client-side HTML5 route cleanups
  const handleSetTab = (tab: 'dashboard' | 'profile' | 'create', bypassAuth = false) => {
    playNotificationSound('tap');

    // Guest Auth Guard for Profile and Create studio tabs
    const isGuest = !auth.currentUser || auth.currentUser.isAnonymous || !auth.currentUser.email;
    if (!bypassAuth && isGuest && (tab === 'profile' || tab === 'create')) {
      setLoginRedirectTab(tab);
      authRedirectQuizIdRef.current = 'login-trigger';
      setAuthRedirectQuizId('login-trigger');
      return;
    }

    setActiveTab(tab);
    setActiveQuizId(null);
    if (tab === 'profile') {
      setUrlProfileId(userId);
      window.history.pushState(null, '', `/profile/${userId}`);
    } else {
      setUrlProfileId(null);
      window.history.pushState(null, '', '/');
    }
  };

  // Trigger login guard when starting any quiz to track progress
  const handleStartQuiz = (quizId: string) => {
    const isGuest = !auth.currentUser || auth.currentUser.isAnonymous || !auth.currentUser.email;
    if (isGuest) {
      authRedirectQuizIdRef.current = quizId;
      setAuthRedirectQuizId(quizId);
    } else {
      setActiveQuizId(quizId);
      window.history.pushState(null, '', `/quiz/${quizId}`);
    }
  };

  const handleExitQuiz = () => {
    setActiveQuizId(null);
    setUrlProfileId(null);
    window.history.pushState(null, '', '/');
    fetchQuizzesList(); // Refresh dashboards ratings
  };

  return (
    <div className={`min-h-screen flex flex-col bg-[#f8fafc] dark:bg-[#0b0f19] text-slate-800 dark:text-slate-100 transition-colors duration-300 relative overflow-x-hidden`}>
      
      {/* Arctic Aurora Waves Background Glow Effect */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden opacity-30 dark:opacity-60 select-none">
        <div 
          className="absolute -top-40 -left-40 w-[600px] h-[500px] bg-gradient-to-tr from-primary/15 via-emerald-500/5 to-purple-600/10 rounded-full filter blur-[120px] transition-all duration-[20s]"
          style={{
            animation: 'pulse 12s infinite ease-in-out alternate'
          }}
        />
        <div 
          className="absolute -bottom-40 -right-40 w-[700px] h-[600px] bg-gradient-to-br from-indigo-500/10 via-teal-400/10 to-rose-500/5 rounded-full filter blur-[140px] transition-all duration-[25s]"
          style={{
            animation: 'pulse 15s infinite ease-in-out alternate-reverse'
          }}
        />
      </div>

      {/* Dynamic background accents */}
      <div className="absolute top-0 left-0 right-0 h-[400px] bg-gradient-to-b from-indigo-50/40 dark:from-indigo-950/10 to-transparent pointer-events-none" />

      {/* Header component */}
      <Header
        currentTab={activeTab}
        setTab={handleSetTab}
        darkMode={darkMode}
        setDarkMode={setDarkMode}
        colorTheme={colorTheme}
        setColorTheme={setColorTheme}
        userName={userName}
        setUserName={(name) => {
          setUserName(name);
          localStorage.setItem('quiz_userName', name);
        }}
        userId={userId}
        onLogin={() => {
          authRedirectQuizIdRef.current = 'login-trigger';
          setAuthRedirectQuizId('login-trigger');
        }}
        onLogout={handleGoogleLogout}
        lang={lang}
        setLang={setLang}
        isPremium={isUserPremium}
      />

      {/* Interactive Web Push API Opt-in Header Banner */}
      <AnimatePresence>
        {showPushBanner && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="w-full bg-gradient-to-r from-primary/10 to-transparent border-b border-primary/20 text-slate-800 dark:text-slate-100 overflow-hidden relative z-35"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          >
            <div className="max-w-6xl mx-auto px-4 py-3 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs font-semibold">
              <div className="flex items-center gap-2.5" style={{ textAlign: lang === 'ar' ? 'right' : 'left' }}>
                <div className="p-2 rounded-xl bg-primary/20 text-primary flex-shrink-0">
                  <Bell className="w-4 h-4 text-primary animate-bounce" />
                </div>
                <div>
                  <h4 className="font-black text-slate-900 dark:text-slate-100">{lang === 'ar' ? '🏆 فعل إشعارات لوحة المتصدرين الحية!' : '🏆 Enable Live Leaderboard Alerts!'}</h4>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-semibold leading-normal mt-0.5">
                    {lang === 'ar' 
                      ? 'احصل على إشعار فوري من المتصفح عندما يقوم طالب آخر بكسر رقمك القياسي واحتلال الصدارة!'
                      : 'Get real-time browser notifications instantly if another player beats your high score on any quiz.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    const res = await pushNotificationsManager.requestPermission();
                    if (res === 'granted') {
                      playNotificationSound('success');
                    }
                    setShowPushBanner(false);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-[11px] font-black cursor-pointer shadow-sm shadow-primary/20 transition-all hover:scale-103"
                >
                  {lang === 'ar' ? 'تفعيل الإشعارات الآن 🔔' : 'Enable Notifications 🔔'}
                </button>
                <button
                  onClick={() => {
                    localStorage.setItem('quiz_push_banner_dismissed', 'true');
                    setShowPushBanner(false);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/60 text-slate-400 dark:text-slate-500 hover:text-slate-600 cursor-pointer text-[11px]"
                >
                  {lang === 'ar' ? 'ليس الآن' : 'Later'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dynamic Slide-down Push Notification Toast Alert */}
      <AnimatePresence>
        {activePush && (
          <motion.div
            initial={{ opacity: 0, y: -80, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -40, scale: 0.95 }}
            className="fixed top-20 right-4 left-4 sm:left-auto sm:right-6 sm:w-96 z-50 p-4 rounded-2xl bg-[#0b0f19] text-white border border-primary/25 shadow-2xl flex gap-3.5 items-start cursor-pointer select-none ring-1 ring-primary/40"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            onClick={() => {
              setActiveQuizId(activePush.quizId === 'mock-quiz-id' ? quizzes[0]?.id || null : activePush.quizId);
              setActivePush(null);
            }}
          >
            <div className="p-2.5 rounded-xl bg-primary/20 text-primary flex-shrink-0 animate-pulse">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1 text-right flex-1" style={{ textAlign: lang === 'ar' ? 'right' : 'left' }}>
              <h5 className="font-display font-black text-xs text-amber-300 flex items-center gap-1">
                <span>{lang === 'ar' ? '🏆 كسر الرقم القياسي للتو!' : '🏆 Leaderboard Record Broken!'}</span>
              </h5>
              <p className="text-[11px] text-slate-300 leading-relaxed font-semibold">
                {activePush.body}
              </p>
              <div className="flex items-center justify-between text-[9px] text-slate-500 pt-1 border-t border-slate-800/80 mt-1.5">
                <span>{lang === 'ar' ? 'اضغط لتحدي البطل من جديد ⚡' : 'Click to reclaim your throne ⚡'}</span>
                <span className="font-mono">Web Push API</span>
              </div>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setActivePush(null);
              }}
              className="text-slate-500 hover:text-white text-xs"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main page frame wrapping */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        
        {/* Dynamic screen display selection routing */}
        {activeQuizId ? (
          <QuizResolver
            quizId={activeQuizId}
            userId={userId}
            userName={userName}
            onGoHome={handleExitQuiz}
            onShareQuiz={(id, title, desc) => setSharingQuiz({ id, title, description: desc })}
            lang={lang}
          />
        ) : (
          <div className="animate-fade-in">
            {activeTab === 'dashboard' && (
              <LandingPage
                quizzes={quizzes}
                isLoading={isLoadingQuizzes}
                currentUserEmail={userEmail}
                currentUserId={userId}
                onRefresh={fetchQuizzesList}
                onStartQuiz={handleStartQuiz}
                onCreateQuizTab={() => handleSetTab('create')}
                onShareQuiz={(id, title, desc) => setSharingQuiz({ id, title, description: desc })}
                onEditQuiz={(quiz) => {
                  setQuizToEdit(quiz);
                  setActiveTab('create');
                }}
                onDeleteQuiz={async (quizId) => {
                  try {
                    await deleteQuiz(quizId);
                    playNotificationSound('delete');
                    await fetchQuizzesList();
                  } catch (e) {
                    console.error(e);
                    alert(lang === 'ar' ? 'عذراً، فشل حذف الاختبار من خوادم قاعدة البيانات.' : 'Error, failed to remove quiz from server.');
                  }
                }}
                lang={lang}
                onLoginClick={() => {
                  authRedirectQuizIdRef.current = 'login-trigger';
                  setAuthRedirectQuizId('login-trigger');
                }}
              />
            )}

            {activeTab === 'create' && (
              <QuizCreator
                userId={userId}
                userName={userName}
                quizToEdit={quizToEdit}
                onQuizCreated={() => {
                  setQuizToEdit(null);
                  handleSetTab('dashboard');
                  fetchQuizzesList();
                }}
                onCancelEdit={() => {
                  setQuizToEdit(null);
                  handleSetTab('dashboard');
                }}
                lang={lang}
              />
            )}

            {activeTab === 'profile' && (
              <UserProfile
                profileId={urlProfileId || userId}
                currentUserId={userId}
                currentUserName={userName}
                currentUserEmail={userEmail}
                onUpdateName={(name) => {
                  setUserName(name);
                  localStorage.setItem('quiz_userName', name);
                }}
                 onStartQuiz={handleStartQuiz}
                 onShareQuiz={(id, title, desc) => setSharingQuiz({ id, title, description: desc })}
                lang={lang}
                colorTheme={colorTheme}
                onPremiumStatusChange={setIsUserPremium}
              />
            )}
          </div>
        )}

      </main>

      {/* Footer copyright */}
      <footer className="w-full border-t border-slate-100 dark:border-slate-800 bg-white/60 dark:bg-[#090d16] py-6 text-center text-xs text-slate-400 dark:text-slate-500 font-medium print:hidden transition-colors">
        <p>{lang === 'ar' ? 'جميع الحقوق محفوظة لموقع Quiz Space © 2026 - بواسطة يوسف بدوي' : 'All rights reserved © 2026 Quiz Space - Built by Youssef Badawy'}</p>
      </footer>

      {/* Onboarding tour guide overlay */}
      <AnimatePresence>
        {showOnboarding && (
          <OnboardingTour
            activeTab={activeTab}
            setActiveTab={(tab) => handleSetTab(tab, true)}
            onClose={() => setShowOnboarding(false)}
          />
        )}
      </AnimatePresence>

      {/* Beautiful Forced/Manual Welcoming Login Screen Overlay */}
      <AnimatePresence>
        {authRedirectQuizId && (() => {
          const isAr = lang === 'ar';
          const isAuthQuiz = authRedirectQuizId !== 'login-trigger';
          const targetQuiz = isAuthQuiz ? quizzes.find(q => q.id === authRedirectQuizId) : null;
          const authQuizTitle = targetQuiz?.title || '';

          // Determine heading based on context
          let modalHeading = '';
          let modalSubtitle = '';
          if (isAuthQuiz) {
            modalHeading = isAr 
              ? `مطلوب التحقق من حسابك لبدء الحل 🏆`
              : `Account Verification Required to Begin 🏆`;
            modalSubtitle = isAr
              ? `أنت على وشك البدء في حل «${authQuizTitle || 'الاختبار التفاعلي'}». يرجى تسجيل الدخول بحساب Google لحفظ إجاباتك فورياً، إصدار شهادتك الرسمية، والتنافس على الصدارة!`
              : `You are about to start "${authQuizTitle || 'the interactive quiz'}". Please sign in with Google to preserve your results, issue printable PDF diplomas, and join the global leaderboards!`;
          } else if (loginRedirectTab === 'profile') {
            modalHeading = isAr
              ? `سجل دخولك للوصول إلى لوحة معطياتك الشاملة 👤`
              : `Sign in to Access Your Stats Panel 👤`;
            modalSubtitle = isAr
              ? `سجل دخولك الآن لاستعراض إحصائياتك الأكاديمية الشاملة، مراجعة محاولاتك السابقة، وطباعة شهادات تقديرك المكتسبة.`
              : `Sign in with Google to view your comprehensive score history, track learning progress, and print your verified graduation certificates.`;
          } else if (loginRedirectTab === 'create') {
            modalHeading = isAr
              ? `مرحباً بك في استوديو صناعة الاختبارات 🎨`
              : `Welcome to the Creator Studio 🎨`;
            modalSubtitle = isAr
              ? `صناعة وتوليد أسئلة الاختبارات بمحركات الذكاء الاصطناعي التوليدي من Gemini متاحة مجاناً بحسابك لحفظ إبداعاتك ومشاركتها مع متميزي العالم.`
              : `Designing and generating quizzes from images with Gemini AI is free and requires authenticating to preserve your workspace resources.`;
          } else {
            modalHeading = isAr
              ? `مرحباً بك مجدداً في Quiz Space! ✨`
              : `Welcome Back to Quiz Space! ✨`;
            modalSubtitle = isAr
              ? `الفضاء الأكاديمي التفاعلي للتعلم وصناعة الاختبارات وتتبع مسيرتك الدراسية بنقرة واحدة.`
              : `Your personalized interactive orbit for compiling exams, testing physical textbooks, and tracking high-score streaks.`;
          }

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-[#05060b]/92 backdrop-blur-md">
              <motion.div
                initial={{ scale: 0.94, opacity: 0, y: 15 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.94, opacity: 0 }}
                className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-[#111827] rounded-3xl p-5 sm:p-8 space-y-4 sm:space-y-6 shadow-2xl border border-slate-100 dark:border-slate-800 text-right relative font-sans scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-800"
                dir={isAr ? 'rtl' : 'ltr'}
                style={{ textAlign: isAr ? 'right' : 'left' }}
              >
                {/* Visual background orbits */}
                <div className="absolute top-0 right-0 w-36 h-36 bg-primary/10 rounded-full blur-2xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-36 h-36 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />

                <div className={`flex ${isAr ? 'justify-start' : 'justify-end'}`}>
                  <button 
                    onClick={() => {
                      if (isAuthQuiz && authRedirectQuizId) {
                        setActiveQuizId(authRedirectQuizId);
                        window.history.pushState(null, '', `/quiz/${authRedirectQuizId}`);
                      }
                      authRedirectQuizIdRef.current = null;
                      setAuthRedirectQuizId(null);
                      setLoginRedirectTab(null);
                    }}
                    className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 dark:text-slate-500 hover:text-red-500 transition-colors cursor-pointer"
                    title={isAr ? 'تخطي للحل كزائر' : 'Skip & solve as guest'}
                  >
                    <XCircle className="w-5.5 h-5.5" />
                  </button>
                </div>

                <div className="space-y-2 text-center">
                  <div className="mx-auto w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center">
                    <CosmicLogo className="w-full h-full" />
                  </div>
                  <h2 className="font-display font-black text-lg sm:text-xl tracking-tight text-slate-950 dark:text-slate-100 leading-snug">
                    {modalHeading}
                  </h2>
                  <p className="text-[10.5px] sm:text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    {modalSubtitle}
                  </p>
                </div>

                {/* Inline Guest Nickname Personalization */}
                <div className="bg-slate-50/70 dark:bg-slate-900/40 p-3 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800/80 space-y-2 text-right">
                  <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 block" style={{ textAlign: isAr ? 'right' : 'left' }}>
                    {isAr ? '👤 تخصيص اسمك كطالب زائر (لتسجيل درجاتك المؤقتة):' : '👤 Customize your guest name (for temporary scores):'}
                  </label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => {
                      setUserName(e.target.value);
                      localStorage.setItem('quiz_userName', e.target.value);
                    }}
                    placeholder={isAr ? 'مثال: أحمد الدوسري، طالب متميز...' : 'e.g., Jane Doe, Star Scholar...'}
                    className="w-full px-3 py-1.5 sm:py-2 rounded-xl border border-slate-200 dark:border-slate-850 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-650 outline-none focus:border-primary dark:focus:border-primary-hover transition-all"
                    style={{ textAlign: isAr ? 'right' : 'left' }}
                  />
                </div>

                <div className="bg-[#fcf8f2] dark:bg-amber-950/10 p-4 sm:p-5 rounded-2.5xl space-y-2.5 border border-amber-100/50 dark:border-amber-950/20 text-right">
                  <h4 className="text-xs font-black text-amber-600 dark:text-amber-400 border-b border-amber-100/40 dark:border-amber-905/30 pb-1" style={{ textAlign: isAr ? 'right' : 'left' }}>
                    {isAr ? 'لماذا ينصح بتفعيل تسجيل الدخول؟ 🤔' : 'Why connect your Google account? 🤔'}
                  </h4>
                  <ul className="space-y-2 text-[10.5px] sm:text-[11px] text-slate-600 dark:text-slate-350">
                    <li className="flex items-start gap-2.5">
                      <span className="text-indigo-500 font-bold text-xs">✓</span>
                      <span><strong>{isAr ? 'حفظ وحماية تقدمك الفردي:' : 'Preserve Progress:'}</strong> {isAr ? 'أرشفة شاملة وسجل أكاديمي كامل لجميع حلولك وتفاصيل محاولاتك.' : 'Keep a full academic transcript of all your interactive quiz attempts.'}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-indigo-500 font-bold text-xs">✓</span>
                      <span><strong>{isAr ? 'شهادات تخرج باسمك الحقيقي:' : 'Verified PDF Certificates:'}</strong> {isAr ? 'توليد شهادات مهارية حية باسمك الشخصي فوراً لطباعتها ومشاركتها.' : 'Instantly compose and print certified mastery diplomas featuring your chosen real name.'}</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="text-indigo-500 font-bold text-xs">✓</span>
                      <span><strong>صعود لوحات الشرف والترتيب الحية:</strong> {isAr ? 'تمثيل اسمك الحقيقي في صدارة منجزات الطلاب وتحدي المنافسين.' : 'Securely bind your scores to lock in the absolute highest streaks on live lists.'}</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-3 pt-1">
                  <button
                    onClick={async () => {
                      await handleGoogleLogin();
                    }}
                    className="w-full py-3 sm:py-3.5 rounded-2.5xl bg-primary hover:bg-primary-hover text-white font-black text-xs sm:text-sm shadow-xl shadow-primary/20 transition-all flex items-center justify-center gap-2.5 cursor-pointer hover:-translate-y-0.5 active:translate-y-0"
                  >
                    <svg className="w-4 h-4 text-white" viewBox="0 0 24 24">
                      <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>{isAr ? 'تأكيد التسجيل بحساب Google للبدء 🚀' : 'Confirm & Authenticate via Google 🚀'}</span>
                  </button>

                  {isAuthQuiz && (
                    <button
                      onClick={() => {
                        authRedirectQuizIdRef.current = null;
                        setAuthRedirectQuizId(null);
                        setLoginRedirectTab(null);
                        setActiveQuizId(authRedirectQuizId);
                        window.history.pushState(null, '', `/quiz/${authRedirectQuizId}`);
                      }}
                      className="w-full py-2.5 sm:py-3 rounded-2.5xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-100 font-extrabold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-200 dark:border-slate-700"
                    >
                      <span>{isAr ? 'المتابعة كطالب زائر وحل الاختبار فوراً 👤' : 'Continue as guest & solve quiz instantly 👤'}</span>
                    </button>
                  )}
                  
                  {/* Iframe tip with instant link */}
                  <div className="text-center text-[10px] text-slate-400 dark:text-slate-500 font-extrabold leading-normal pt-1">
                    {isAr
                      ? '💡 تواجه مشكلة في تسجيل الدخول؟ إذا تم حظر النوافذ المنبثقة من متصفحك لوجود التطبيق في وضع المعاينة،'
                      : '💡 Having trouble? If popups are blocked inside the preview iframe, you can'}
                    {' '}
                    <button
                      onClick={() => {
                        authRedirectQuizIdRef.current = null;
                        setAuthRedirectQuizId(null);
                        setLoginRedirectTab(null);
                        window.open(window.location.href, '_blank');
                      }}
                      className="text-indigo-500 hover:text-indigo-600 underline font-black cursor-pointer bg-transparent border-none p-0 inline"
                    >
                      {isAr ? 'اضغط هنا لفتح التطبيق في نافذة مستقلة ومتابعة الدخول بأمان' : 'click here to open in a new tab & continue login securely'}
                    </button>
                    {isAr ? '.' : '.'}
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Google Pop-up Blocked Fallback/troubleshooter Modal */}
      <AnimatePresence>
        {popupBlocked && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 dark:bg-[#05060b]/95 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="w-full max-w-md bg-white dark:bg-[#111827] rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl border border-rose-100 dark:border-rose-950/80 text-right relative overflow-hidden"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              style={{ textAlign: lang === 'ar' ? 'right' : 'left' }}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/10 rounded-full blur-2xl pointer-events-none" />
              
              <div className={`flex ${lang === 'ar' ? 'justify-start' : 'justify-end'}`}>
                <button
                  onClick={() => setPopupBlocked(false)}
                  className="p-1 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:text-slate-350 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 text-center">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-550">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <h3 className="font-display font-black text-xl text-slate-900 dark:text-slate-100 leading-tight">
                  {lang === 'ar' 
                    ? 'تم حظر نافذة تسجيل الدخول من متصفحك! ⚠️' 
                    : 'Sign-in Pop-up Blocked! ⚠️'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
                  {lang === 'ar' 
                    ? 'يقوم المتصفح بحظر النوافذ المنبثقة تلقائياً لوجود التطبيق حالياً داخل إطار مائي (iframe) آمن لـ Google AI Studio.' 
                    : 'Your browser is blocking pop-ups because the application is running inside a Google AI Studio preview iframe.'}
                </p>
              </div>

              <div className="bg-amber-50/50 dark:bg-amber-950/10 border border-amber-200/50 dark:border-amber-950/40 p-4 rounded-2xl space-y-2 text-xs text-slate-600 dark:text-slate-350">
                <p className="font-bold text-amber-600 dark:text-amber-400">
                  {lang === 'ar' ? 'الحل الفعّال والسريع:' : 'Quick & Easy Solution:'}
                </p>
                <p className="leading-relaxed font-semibold">
                  {lang === 'ar' 
                    ? 'افتح التطبيق في علامة تبويب كاملة ومستقلة لتسجيل الدخول بأمان وتجنب عوائق الحظر المطبقة من المتصفح.' 
                    : 'Open the application in a separate full tab to sign in securely and bypass iframe constraints.'}
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => {
                    setPopupBlocked(false);
                    window.open(window.location.href, '_blank');
                  }}
                  className="w-full py-3.5 rounded-2xl bg-primary hover:bg-primary-hover text-white font-bold text-xs sm:text-sm shadow-lg shadow-primary/20 transition-all flex items-center justify-center gap-2 cursor-pointer hover:-translate-y-0.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'فتح التطبيق في نافذة مستقلة ↗' : 'Open App in New Tab ↗'}</span>
                </button>

                <button
                  onClick={() => setPopupBlocked(false)}
                  className="w-full py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer"
                >
                  {lang === 'ar' ? 'إغلاق ومتابعة كزائر 👤' : 'Close & Continue as Guest 👤'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Share Modal overlay */}
      <AnimatePresence>
        {sharingQuiz && (
          <ShareModal
            quizId={sharingQuiz.id}
            quizTitle={sharingQuiz.title}
            quizDescription={sharingQuiz.description}
            onClose={() => setSharingQuiz(null)}
          />
        )}
      </AnimatePresence>

    </div>
  );
}
