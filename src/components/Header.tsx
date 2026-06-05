/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Sparkles, Sun, Moon, Award, User, Layers, BookOpen, LogIn, LogOut, Globe } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { translations } from '../lib/i18n';
import CosmicLogo from './CosmicLogo';


interface HeaderProps {
  currentTab: 'dashboard' | 'profile' | 'create';
  setTab: (tab: 'dashboard' | 'profile' | 'create') => void;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  colorTheme: string;
  setColorTheme: (theme: string) => void;
  userName: string;
  setUserName: (name: string) => void;
  userId: string;
  onLogin: () => void;
  onLogout: () => void;
  lang: 'ar' | 'en';
  setLang: (lang: 'ar' | 'en') => void;
  isPremium?: boolean;
}

export default function Header({
  currentTab,
  setTab,
  darkMode,
  setDarkMode,
  colorTheme,
  setColorTheme,
  userName,
  setUserName,
  userId,
  onLogin,
  onLogout,
  lang,
  setLang,
  isPremium
}: HeaderProps) {
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [tempName, setTempName] = React.useState(userName);
  const [isThemeOpen, setIsThemeOpen] = React.useState(false);

  const t = translations[lang];

  const themes = [
    { id: 'indigo', name: t.themeIndigo, emoji: '🌌', color: 'from-indigo-500 to-purple-600' },
    { id: 'emerald', name: t.themeEmerald, emoji: '🌿', color: 'from-teal-500 to-emerald-600' },
    { id: 'sunset', name: t.themeSunset, emoji: '🌅', color: 'from-rose-500 to-orange-500' },
    { id: 'sky', name: t.themeSky, emoji: '💙', color: 'from-sky-500 to-cyan-500' },
    { id: 'honey', name: t.themeHoney, emoji: '🍯', color: 'from-amber-500 to-yellow-500' }
  ];

  const saveName = () => {
    if (tempName.trim()) {
      setUserName(tempName.trim());
      localStorage.setItem('quiz_userName', tempName.trim());
    }
    setIsEditingName(false);
  };

  const isGuest = !userId || userId.startsWith('user-');

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0b0f19]/80 backdrop-blur-md transition-colors duration-300">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 w-full flex-row gap-2">
          
          {/* Logo & Headline */}
          <div className="flex items-center gap-1.5 sm:gap-3.5 cursor-pointer group select-none" onClick={() => setTab('dashboard')}>
            <motion.div 
              className="relative flex items-center justify-center w-9 h-9 sm:w-13 sm:h-13 rounded-2xl bg-white/95 dark:bg-slate-900 border border-slate-200/50 dark:border-slate-800/80 p-1 shadow-md"
              whileHover={{ scale: 1.12, rotate: [0, -6, 6, 0] }}
              transition={{ duration: 0.5, type: "spring", stiffness: 220 }}
            >
              <CosmicLogo className="w-full h-full" animate={true} />
              {/* Pulsing state beacon */}
              <div className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1">
                <span className="flex h-1.5 w-1.5 sm:h-2 sm:w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-1.5 sm:h-2 sm:w-2 bg-primary"></span>
                </span>
              </div>
            </motion.div>
            <div className="flex flex-col text-right">
              <h1 className="font-display font-black text-xs sm:text-lg tracking-tight bg-gradient-to-r from-gradient-from to-gradient-to bg-clip-text text-transparent leading-none flex items-center gap-0.5 sm:gap-1.5">
                Quiz <span className="hidden xs:inline text-slate-800 dark:text-slate-100 font-extrabold">Space</span>
                <Sparkles className="w-3 h-3 sm:w-4.5 sm:h-4.5 text-primary animate-pulse" />
              </h1>
              <span className="hidden md:block text-[9.5px] text-slate-400 dark:text-slate-500 font-extrabold tracking-normal mt-0.5">
                {t.appSubName}
              </span>
            </div>
          </div>

          {/* Navigation Tabs (3D physical deck) */}
          <nav className="flex items-center gap-1 sm:gap-2 p-1.5 bg-slate-100/60 dark:bg-slate-900/40 rounded-2xl border border-slate-200/50 dark:border-slate-800/40 shadow-inner">
            <motion.button
              whileHover={{ y: -3, scale: 1.05 }}
              whileTap={{ y: 0.5, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 450, damping: 14 }}
              onClick={() => setTab('dashboard')}
              className={`relative flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all duration-300 cursor-pointer select-none ${
                currentTab === 'dashboard'
                  ? 'bg-gradient-to-b from-primary to-primary-hover text-white shadow-[0_5px_15px_rgba(var(--color-primary-rgb),0.35)] border-t border-white/35 border-b-4 border-primary-dark/80 text-shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-slate-800/40'
              }`}
            >
              <Layers className={`w-4 h-4 transition-transform duration-300 ${currentTab === 'dashboard' ? 'scale-110 rotate-3' : ''}`} />
              <span className="hidden sm:inline">{t.tabDashboard}</span>
              {currentTab === 'dashboard' && (
                <motion.div
                  layoutId="tabGlowRing"
                  className="absolute -inset-0.5 rounded-xl border border-primary/30 dark:border-primary/50 blur-xs pointer-events-none"
                  transition={{ type: "spring", stiffness: 350, damping: 18 }}
                />
              )}
            </motion.button>

            <motion.button
              id="nav-btn-create"
              whileHover={{ y: -3, scale: 1.05 }}
              whileTap={{ y: 0.5, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 450, damping: 14 }}
              onClick={() => setTab('create')}
              className={`relative flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all duration-300 cursor-pointer select-none ${
                currentTab === 'create'
                  ? 'bg-gradient-to-b from-primary to-primary-hover text-white shadow-[0_5px_15px_rgba(var(--color-primary-rgb),0.35)] border-t border-white/35 border-b-4 border-primary-dark/80 text-shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-slate-800/40'
              }`}
            >
              <BookOpen className={`w-4 h-4 transition-transform duration-300 ${currentTab === 'create' ? 'scale-110 rotate-3' : ''}`} />
              <span className="hidden sm:inline">{t.tabCreate}</span>
              {currentTab === 'create' && (
                <motion.div
                  layoutId="tabGlowRing"
                  className="absolute -inset-0.5 rounded-xl border border-primary/30 dark:border-primary/50 blur-xs pointer-events-none"
                  transition={{ type: "spring", stiffness: 350, damping: 18 }}
                />
              )}
            </motion.button>

            <motion.button
              whileHover={{ y: -3, scale: 1.05 }}
              whileTap={{ y: 0.5, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 450, damping: 14 }}
              onClick={() => setTab('profile')}
              className={`relative flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all duration-300 cursor-pointer select-none ${
                currentTab === 'profile'
                  ? 'bg-gradient-to-b from-primary to-primary-hover text-white shadow-[0_5px_15px_rgba(var(--color-primary-rgb),0.35)] border-t border-white/35 border-b-4 border-primary-dark/80 text-shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-slate-800/40'
              }`}
            >
              <User className={`w-4 h-4 transition-transform duration-300 ${currentTab === 'profile' ? 'scale-110 rotate-3' : ''}`} />
              <span className="hidden sm:inline">{t.tabProfile}</span>
              {currentTab === 'profile' && (
                <motion.div
                  layoutId="tabGlowRing"
                  className="absolute -inset-0.5 rounded-xl border border-primary/30 dark:border-primary/50 blur-xs pointer-events-none"
                  transition={{ type: "spring", stiffness: 350, damping: 18 }}
                />
              )}
            </motion.button>
          </nav>

          {/* User Profile Info, Theme Select & Dark Mode */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Quick Name Edit */}
            <div className={`hidden lg:flex items-center gap-2 border px-3 py-1.5 rounded-xl text-xs ${
              isPremium 
                ? 'bg-amber-500/10 dark:bg-amber-500/20 border-amber-500/30' 
                : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700'
            }`}>
              {isPremium ? (
                <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
              ) : (
                <Award className="w-3.5 h-3.5 text-slate-400" />
              )}
              {isEditingName ? (
                <input
                  type="text"
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  onBlur={saveName}
                  onKeyDown={(e) => e.key === 'Enter' && saveName()}
                  className="w-24 bg-transparent outline-none border-b border-primary text-slate-800 dark:text-slate-200 text-xs text-center font-bold"
                  autoFocus
                />
              ) : (
                <span
                  onClick={() => setIsEditingName(true)}
                  className={`font-black flex items-center gap-1 cursor-pointer hover:text-primary transition-colors ${
                    isPremium ? 'text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-300'
                  }`}
                  title={t.editName}
                >
                  {userName}
                  {isPremium && <span className="text-[9px] bg-amber-500 text-slate-900 border border-amber-400 rounded-md px-1 py-[1.5px] scale-95 font-extrabold shadow-sm select-none">تاج 👑</span>}
                </span>
              )}
            </div>

            {/* Google Authentication Triggers */}
            {isGuest ? (
              <button
                onClick={onLogin}
                className="flex items-center gap-1 sm:gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl bg-primary hover:bg-primary-hover text-white font-black text-[10px] sm:text-xs transition-colors cursor-pointer shadow-sm shadow-primary/15"
                title={t.googleLogin}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.googleLogin}</span>
              </button>
            ) : (
              <button
                onClick={onLogout}
                className="flex items-center gap-1 px-3 py-1.5 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/20 text-slate-500 hover:text-red-650 font-bold text-[10px] sm:text-xs transition-colors cursor-pointer border border-transparent hover:border-red-100 dark:hover:border-red-950/30"
                title={t.logout}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.logout}</span>
              </button>
            )}

            {/* Language Switch Button */}
            <button
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              className="flex items-center justify-center gap-1 px-2.5 h-8 sm:h-10 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-primary-light dark:hover:bg-primary/10 border border-slate-100 dark:border-slate-755 text-slate-700 dark:text-slate-300 transition-all duration-200 cursor-pointer font-bold text-xs"
              title={lang === 'ar' ? 'English' : 'العربية'}
            >
              <Globe className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline text-[10px] uppercase font-mono">{lang === 'ar' ? 'en' : 'ar'}</span>
            </button>

            {/* Vibrant Cheerful Palette Selector Popover */}
            <div className="relative">
              <button
                onClick={() => setIsThemeOpen(!isThemeOpen)}
                className="flex items-center justify-center w-8 sm:w-10 h-8 sm:h-10 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-primary-light dark:hover:bg-primary/10 border border-slate-100 dark:border-slate-750 text-slate-700 dark:text-slate-300 transition-all duration-200 cursor-pointer"
                title={t.chooseTheme}
              >
                <span className="text-sm select-none">{themes.find(t => t.id === colorTheme)?.emoji || '🌌'}</span>
              </button>

              <AnimatePresence>
                {isThemeOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsThemeOpen(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute left-0 mt-2 w-48 bg-white dark:bg-[#111827] border border-slate-200/60 dark:border-slate-800 rounded-2xl shadow-xl p-2 z-50 space-y-1 font-sans text-right"
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                    >
                      <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                        {t.chooseTheme}
                      </div>
                      {themes.map((themeElem) => (
                        <button
                          key={themeElem.id}
                          onClick={() => {
                            setColorTheme(themeElem.id);
                            setIsThemeOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                            colorTheme === themeElem.id 
                              ? 'text-primary bg-primary-light/60 dark:bg-primary/10 font-black' 
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span>{themeElem.emoji}</span>
                            <span>{themeElem.name}</span>
                          </div>
                          <span className={`w-3 h-3 rounded-full bg-gradient-to-tr ${themeElem.color} border border-white dark:border-slate-900 shadow-xs`} />
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Dark Mode Toggle Button */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="flex items-center justify-center w-8 sm:w-10 h-8 sm:h-10 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-primary-light dark:hover:bg-primary/10 border border-slate-100 dark:border-slate-750 text-slate-600 dark:text-slate-300 transition-all duration-200 cursor-pointer"
              title={t.toggleTheme}
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-primary" />}
            </button>
          </div>

        </div>
      </div>
    </header>
  );
}
