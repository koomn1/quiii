/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Quiz, QuizCompletion, UserStats, Promotion, Coupon } from '../types';
import { 
  Award, Layers, Clipboard, CheckCircle, Calendar, Play, BookOpen, 
  Star, RefreshCw, UserCheck, ShieldAlert, Sparkles, UploadCloud, 
  Check, X, Shield, Lock, CreditCard, Check as YesIcon, ThumbsUp, ThumbsDown, Share2, Tag, Percent, Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, 
  CartesianGrid, Tooltip 
} from 'recharts';
import { 
  getUserProfileStats, saveUserProfile, createPremiumRequest, 
  getPremiumRequests, updatePremiumRequest, getPromotions, savePromotion, deletePromotion,
  getCoupons, getCouponByCode, saveCoupon, deleteCoupon
} from '../lib/db';
import { translations } from '../lib/i18n';
import { getAppOrigin } from '../lib/origin';

interface UserProfileProps {
  profileId: string;
  currentUserId: string;
  currentUserName: string;
  currentUserEmail?: string | null;
  onUpdateName: (name: string) => void;
  onStartQuiz: (quizId: string) => void;
  onShareQuiz: (quizId: string, quizTitle: string, quizDescription?: string) => void;
  lang?: 'ar' | 'en';
  colorTheme?: string;
  onPremiumStatusChange?: (isPremium: boolean) => void;
}

export default function UserProfile({
  profileId,
  currentUserId,
  currentUserName,
  currentUserEmail,
  onUpdateName,
  onStartQuiz,
  onShareQuiz,
  lang = 'ar',
  colorTheme = 'indigo',
  onPremiumStatusChange
}: UserProfileProps) {
  const t = translations[lang];
  const isAr = lang === 'ar';

  const themeList = [
    { id: 'indigo', primary: '#4f46e5' },
    { id: 'emerald', primary: '#0d9488' },
    { id: 'sunset', primary: '#e11d48' },
    { id: 'sky', primary: '#0284c7' },
    { id: 'honey', primary: '#d97706' }
  ];
  const activePrimaryColor = themeList.find(theme => theme.id === colorTheme)?.primary || '#4f46e5';

  const [profileData, setProfileData] = React.useState<UserStats | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [newName, setNewName] = React.useState(currentUserName);
  const [copiedProfileId, setCopiedProfileId] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'creations' | 'completions' | 'ratings'>('creations');

  // Subscription state
  const [selectedPlan, setSelectedPlan] = React.useState<'silver' | 'gold' | 'diamond'>('silver');
  const [receiptBase64, setReceiptBase64] = React.useState<string | null>(null);
  const [isSubmittingPremium, setIsSubmittingPremium] = React.useState(false);
  const [premiumSuccessMsg, setPremiumSuccessMsg] = React.useState('');
  const [premiumErrorMsg, setPremiumErrorMsg] = React.useState('');

  // Admin section state
  const [adminRequests, setAdminRequests] = React.useState<any[]>([]);
  const [isLoadingAdmin, setIsLoadingAdmin] = React.useState(false);
  const [rejectReasonInput, setRejectReasonInput] = React.useState<{ [key: string]: string }>({});

  // Promotions & Offers state variables
  const [promotionsList, setPromotionsList] = React.useState<Promotion[]>([]);
  const [isLoadingPromotions, setIsLoadingPromotions] = React.useState(false);
  const [promoDiscount, setPromoDiscount] = React.useState<string>('20'); // Percent discount default
  const [promoDurationDays, setPromoDurationDays] = React.useState<string>('5'); // Duration in days default
  const [promoPlansList, setPromoPlansList] = React.useState<string[]>(['silver', 'gold', 'diamond']);
  const [isSavingPromo, setIsSavingPromo] = React.useState(false);

  // Coupon codes UI and management states
  const [couponsList, setCouponsList] = React.useState<Coupon[]>([]);
  const [couponCodeInput, setCouponCodeInput] = React.useState('');
  const [verifiedCoupon, setVerifiedCoupon] = React.useState<Coupon | null>(null);
  const [verificationFeedback, setVerificationFeedback] = React.useState<{ status: 'success' | 'error' | ''; text: string }>({ status: '', text: '' });
  const [isValidatingCoupon, setIsValidatingCoupon] = React.useState(false);

  // Admin coupon form states
  const [newCouponCode, setNewCouponCode] = React.useState('');
  const [newCouponDiscount, setNewCouponDiscount] = React.useState('30');
  const [newCouponMaxUses, setNewCouponMaxUses] = React.useState('50');
  const [newCouponExpiry, setNewCouponExpiry] = React.useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [isSavingCoupon, setIsSavingCoupon] = React.useState(false);

  const isOwnProfile = profileId === currentUserId;
  const isSuperAdmin = currentUserEmail === 'yo01009950871@gmail.com';
  const isUserPremium = !!profileData?.isPremium;

  // Photo upload state & triggers
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = React.useState(false);

  // Compress/Downscale image to fit safely in Firestore document limits and keep it high performance
  const downscaleImage = (base64Str: string, maxWidth = 256, maxHeight = 256): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85)); // compress as JPEG with 0.85 quality
        } else {
          resolve(base64Str);
        }
      };
      img.onerror = () => {
        resolve(base64Str);
      };
    });
  };

  const handleAvatarClick = () => {
    if (isOwnProfile && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1.5 * 1024 * 1024) {
      alert(lang === 'ar' ? 'حجم الصورة الشخصية كبير جداً! يرجى اختيار صورة أقل من 1.5 ميجا بايت لتوفير مساحة المعالجة.' : 'Avatar image is too large! Please upload a photo under 1.5MB.');
      return;
    }

    setIsUploadingPhoto(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const originalBase64 = reader.result as string;
      try {
        // Compress and downscale the photo to a lightweight ~10-20KB JPEG representation
        const compressedBase64 = await downscaleImage(originalBase64, 256, 256);
        
        await saveUserProfile(currentUserId, profileData?.name || currentUserName, compressedBase64, currentUserEmail || undefined);
        if (profileData) {
          setProfileData({
            ...profileData,
            photoURL: compressedBase64
          });
        }
        alert(lang === 'ar' ? 'تم تحديث صورتك الشخصية بنجاح!' : 'Your profile picture has been updated successfully!');
      } catch (err) {
        console.error('Error saving user avatar:', err);
        alert(lang === 'ar' ? 'فشل تحديث صورتك الشخصية، يرجى المحاولة لاحقاً.' : 'Failed to update your profile photo, please try again.');
      } finally {
        setIsUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const plans = [
    {
      id: 'silver' as const,
      name: 'الباقة الفضية (للطلاب المميّزين)',
      basePrice: 29,
      price: '29 ج.م',
      period: 'شهرياً',
      features: [
        'توليد أسئلة غير محدودة بالذكاء الاصطناعي',
        'دعم المسح الضوئي الذكي (OCR) للصور والكتب',
        'مزامنة سحابية كاملة لجميع نتائجك عبر الأجهزة',
        'إعلانات منخفضة وتجربة تصفح سريعة'
      ],
      popular: false,
      color: 'from-slate-400 to-slate-600'
    },
    {
      id: 'gold' as const,
      name: 'الباقة الذهبية (الأكثر طلباً للمعلّمين)',
      basePrice: 79,
      price: '79 ج.م',
      period: 'شهرياً',
      features: [
        'جميع ميزات الباقة الفضية',
        'تنزيل وطباعة تقارير الإجابات بصيغة PDF احترافية',
        'واجهة خالية تماماً من الإعلانات لصفوفك الدراسية',
        'لوحة إحصائية متطورة لقياس مستويات دقة الطلاب',
        'دعم إنشاء أسئلة تحتوي على وسائط متعددة'
      ],
      popular: true,
      color: 'from-amber-500 to-yellow-600'
    },
    {
      id: 'diamond' as const,
      name: 'الباقة الماسية (للمدارس والمؤسسات)',
      basePrice: 199,
      price: '199 ج.م',
      period: 'شهرياً',
      features: [
        'جميع ميزات الباقات السابقة بحدود مطلقة',
        'تصدير درجات الطلاب بصيغ ملفات Excel/XLS',
        'رابط مشاركة مخصص للعلامة التجارية لمنتسبينك',
        'لوحات إحصائية جماعية لمقارنة الفصول المتعددة',
        'دعم فني خاص على مدار الساعة (واتساب/هاتف)'
      ],
      popular: false,
      color: 'from-primary to-gradient-to'
    }
  ];

  const getActivePromotionForPlan = (planId: string): Promotion | null => {
    // Find matching promotions that are active and not expired
    const activePromos = promotionsList.filter((promo) => {
      if (!promo.isActive) return false;
      if (!promo.applicablePlans.includes(planId)) return false;
      const expiry = new Date(promo.endDate);
      return expiry.getTime() >= Date.now();
    });
    // Sort to get the highest discount percentage
    if (activePromos.length === 0) return null;
    return activePromos.sort((a, b) => b.discountPercent - a.discountPercent)[0];
  };

  // Fetch stats on load
  const loadProfile = async () => {
    setIsLoading(true);
    try {
      const data = await getUserProfileStats(profileId);
      setProfileData(data);
      if (data.name) {
        setNewName(data.name);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Admin Requests
  const loadAdminRequests = async () => {
    if (!isSuperAdmin) return;
    setIsLoadingAdmin(true);
    try {
      const reqs = await getPremiumRequests();
      setAdminRequests(reqs);
    } catch (e) {
      console.error('Error loading premium requests:', e);
    } finally {
      setIsLoadingAdmin(false);
    }
  };

  // Fetch promotions list for all users
  const loadPromotionsList = async () => {
    setIsLoadingPromotions(true);
    try {
      const list = await getPromotions();
      setPromotionsList(list);
    } catch (e) {
      console.warn('Error loading promotions list:', e);
    } finally {
      setIsLoadingPromotions(false);
    }
  };

  // Create new promotional special offer
  const handleCreatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    const discountValue = parseInt(promoDiscount);
    const durationValue = parseInt(promoDurationDays);

    if (isNaN(discountValue) || discountValue <= 0 || discountValue > 100) {
      alert(lang === 'ar' ? 'يرجى تحديد نسبة خصم صحيحة بين 1% و 100%' : 'Please specify a discount percentage between 1% and 100%');
      return;
    }
    if (isNaN(durationValue) || durationValue <= 0) {
      alert(lang === 'ar' ? 'يرجى كتابة مدة العرض بالأيام بشكل صحيح' : 'Please specify a valid duration in days');
      return;
    }
    if (promoPlansList.length === 0) {
      alert(lang === 'ar' ? 'يرجى تحديد باقة واحدة على الأقل لتطبيق العرض عليها' : 'Please select at least one package to apply the discount on');
      return;
    }

    setIsSavingPromo(true);
    try {
      // Calculate expiration date
      const end = new Date();
      end.setDate(end.getDate() + durationValue);

      const newPromo: Promotion = {
        id: 'promo_' + Date.now(),
        discountPercent: discountValue,
        endDate: end.toISOString(),
        applicablePlans: promoPlansList,
        isActive: true,
        createdAt: new Date().toISOString()
      };

      await savePromotion(newPromo);
      alert(lang === 'ar' ? 'تم تفعيل وإطلاق العرض الخاص بنجاح على الباقات المحددة!' : 'Special offer activated and published successfully!');
      
      // Reset inputs & Reload
      setPromoPlansList(['silver', 'gold', 'diamond']);
      loadPromotionsList();
    } catch (err) {
      console.error('Error creating promotion:', err);
      alert(lang === 'ar' ? 'حدث خطأ غير متوقع أثناء حفظ العرض.' : 'Unexpected error saving promotion config.');
    } finally {
      setIsSavingPromo(false);
    }
  };

  // Erase/Revoke promotion
  const handleDeletePromotion = async (id: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(lang === 'ar' ? 'هل أنت متأكد من رغبتك في إلغاء وحذف هذا العرض تماماً؟' : 'Are you sure you want to completely delete this offer?')) return;

    try {
      await deletePromotion(id);
      loadPromotionsList();
    } catch (err) {
      console.error('Error deleting promotion:', err);
    }
  };

  // Fetch Coupons (Admin)
  const loadCoupons = async () => {
    if (!isSuperAdmin) return;
    try {
      const list = await getCoupons();
      setCouponsList(list);
    } catch (e) {
      console.warn('Error loading coupons:', e);
    }
  };

  // Create Coupon (Admin)
  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    const code = newCouponCode.trim().toUpperCase();
    const discount = parseInt(newCouponDiscount);
    const maxUses = parseInt(newCouponMaxUses);

    if (!code || !/^[A-Z0-9_\-]+$/.test(code)) {
      alert(lang === 'ar' ? 'يرجى إدخال رمز كود صحيح (حروف وأرقام فقط وبدون مسافات).' : 'Please specify a valid code string (letters, numbers and dashes only with no spaces).');
      return;
    }
    if (isNaN(discount) || discount <= 0 || discount > 100) {
      alert(lang === 'ar' ? 'يرجى كتابة خصم مئوي صحيح بين 1% و 100%' : 'Please specify a discount rate between 1 and 100.');
      return;
    }
    if (isNaN(maxUses) || maxUses <= 0) {
      alert(lang === 'ar' ? 'يرجى تحديد الطاقة الاستيعابية للتفعيل (عدد تفعيلات متاح بحد أقصى).' : 'Please set a valid max uses threshold.');
      return;
    }

    setIsSavingCoupon(true);
    try {
      const newCoup: Coupon = {
        id: code,
        code,
        discountPercent: discount,
        maxUses,
        usedCount: 0,
        expiryDate: new Date(newCouponExpiry).toISOString(),
        isActive: true,
        createdAt: new Date().toISOString()
      };
      await saveCoupon(newCoup);
      alert(lang === 'ar' ? 'تم إنشاء وتعميم كود الخصم الجديد بنجاح!' : 'New discount code deployed successfully!');
      setNewCouponCode('');
      loadCoupons();
    } catch (err) {
      console.error(err);
      alert(lang === 'ar' ? 'فشل إنشاء كود الخصم.' : 'Failed to publish code.');
    } finally {
      setIsSavingCoupon(false);
    }
  };

  // Delete Coupon (Admin)
  const handleDeleteCoupon = async (code: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(lang === 'ar' ? `هل ترغب في تعطيل وحذف الكود ${code} نهائياً؟` : `Are you sure you want to delete coupon ${code}?`)) return;

    try {
      await deleteCoupon(code);
      loadCoupons();
    } catch (e) {
      console.error(e);
    }
  };

  // Verify Coupon Code typed by User
  const handleVerifyCoupon = async () => {
    if (!couponCodeInput.trim()) {
      setVerificationFeedback({
        status: 'error',
        text: lang === 'ar' ? 'يرجى إدخال كود خصم أولاً.' : 'Please enter a coupon code first.'
      });
      return;
    }

    setIsValidatingCoupon(true);
    setVerificationFeedback({ status: '', text: '' });
    setVerifiedCoupon(null);

    try {
      const coupon = await getCouponByCode(couponCodeInput.trim().toUpperCase());
      if (!coupon) {
        setVerificationFeedback({
          status: 'error',
          text: lang === 'ar' ? 'عذراً، كود الخصم هذا غير موجود أو مكتوب بشكل غير صحيح.' : 'Sorry, this coupon code does not exist or is invalid.'
        });
        return;
      }

      if (!coupon.isActive) {
        setVerificationFeedback({
          status: 'error',
          text: lang === 'ar' ? 'هذا الكود غير نشط حالياً.' : 'This coupon is not active right now.'
        });
        return;
      }

      const expiry = new Date(coupon.expiryDate);
      if (expiry.getTime() < Date.now()) {
        setVerificationFeedback({
          status: 'error',
          text: lang === 'ar' ? 'انتهت صلاحية كود الخصم هذا.' : 'This coupon code has expired.'
        });
        return;
      }

      if (coupon.usedCount >= coupon.maxUses) {
        setVerificationFeedback({
          status: 'error',
          text: lang === 'ar' ? 'عذراً، وصل هذا الكود للحد الأقصى من التفعيلات المتاحة.' : 'Sorry, this coupon has reached its maximum activations limit.'
        });
        return;
      }

      // Valid coupon!
      setVerifiedCoupon(coupon);
      const remainingUses = coupon.maxUses - coupon.usedCount;
      setVerificationFeedback({
        status: 'success',
        text: lang === 'ar' 
          ? `تهانينا! تم التحقق وتطبيق خصم إضافي بقيمة ${coupon.discountPercent}%! المتبقي ${remainingUses} تفعيل.` 
          : `Congratulations! Code verified, applying extra ${coupon.discountPercent}% discount! ${remainingUses} activations remaining.`
      });
    } catch (e) {
      console.error(e);
      setVerificationFeedback({
        status: 'error',
        text: lang === 'ar' ? 'فشل التحقق من الكود، يرجى المحاولة لاحقاً.' : 'Verification failed, please try again.'
      });
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  React.useEffect(() => {
    loadProfile();
    loadPromotionsList();
    if (isSuperAdmin) {
      loadAdminRequests();
      loadCoupons();
    }
  }, [profileId, currentUserId, currentUserEmail]);

  const handleUpdateNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed && isOwnProfile) {
      try {
        await saveUserProfile(currentUserId, trimmed);
        onUpdateName(trimmed);
        setIsEditingName(false);
        loadProfile();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleCopyProfileLink = () => {
    const url = `${getAppOrigin()}/profile/${profileId}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url)
          .then(() => {
            setCopiedProfileId(true);
            setTimeout(() => setCopiedProfileId(false), 2000);
          })
          .catch(() => {
            fallbackProfileCopy(url);
          });
      } else {
        fallbackProfileCopy(url);
      }
    } catch (_) {
      fallbackProfileCopy(url);
    }
  };

  const fallbackProfileCopy = (text: string) => {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      const successful = document.execCommand('copy');
      if (successful) {
        setCopiedProfileId(true);
        setTimeout(() => setCopiedProfileId(false), 2000);
      } else {
        alert(lang === 'ar' ? "برجاء تحديد الرابط ونسخه يدوياً" : "Please select and copy the link manually.");
      }
    } catch (err) {
      alert(lang === 'ar' ? "برجاء تحديد الرابط ونسخه يدوياً" : "Please select and copy the link manually.");
    }
    document.body.removeChild(textArea);
  };

  // Receipt File Processing to Base64 Url representation
  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setPremiumErrorMsg('حجم الصورة كبير جداً، يرجى رفع صورة أقل من 2 ميغابايت لعطل خوادم المعالجة.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setReceiptBase64(reader.result as string);
      setPremiumErrorMsg('');
    };
    reader.readAsDataURL(file);
  };

  // Submit Upgrade Premium request to Firestore
  const handleUpgradeRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptBase64) {
      setPremiumErrorMsg('يرجى التقاط ورفع صورة إيصال الدفع التوضيحي أولاً لإثبات السداد.');
      return;
    }

    setIsSubmittingPremium(true);
    setPremiumSuccessMsg('');
    setPremiumErrorMsg('');

    const reqId = 'req-' + Date.now();
    const targetPlan = plans.find((p) => p.id === selectedPlan);
    let finalPriceStr = targetPlan?.price || '0 ج.m';
    if (targetPlan) {
      const activePromo = getActivePromotionForPlan(targetPlan.id);
      let discPercent = activePromo ? activePromo.discountPercent : 0;
      if (verifiedCoupon) {
        discPercent = Math.min(100, discPercent + verifiedCoupon.discountPercent);
      }
      if (discPercent > 0) {
        const finalPriceNum = Math.round(targetPlan.basePrice * (1 - discPercent / 100));
        finalPriceStr = `${finalPriceNum} ج.م (بخصم إجمالي ${discPercent}%)`;
      }
    }

    const requestPayload = {
      id: reqId,
      userId: currentUserId,
      userName: currentUserName,
      userEmail: currentUserEmail || 'guest-user@quizspace.app',
      receiptUrl: receiptBase64,
      status: 'pending',
      planName: targetPlan?.name || selectedPlan,
      planPrice: finalPriceStr,
      promoCodeUsed: verifiedCoupon ? verifiedCoupon.code : '',
      createdAt: new Date().toISOString()
    };

    try {
      await createPremiumRequest(reqId, requestPayload);
      setPremiumSuccessMsg('تم إرسال مستند التحويل بامتياز! جاري التدقيق والاعتماد الفوري من الإدارة وتنشيط مميزات حسابك خلال ساعتين بحد أقصى.');
      setReceiptBase64(null);
    } catch (err) {
      console.error(err);
      setPremiumErrorMsg('فشل إرسال الطلب، يرجى التأكد من استقرار شبكتك وإعادة المحاولة.');
    } finally {
      setIsSubmittingPremium(false);
    }
  };

  // Admin Accept / Reject Upgrade Function (approveSubscription)
  const approveSubscription = async (requestId: string, status: 'approved' | 'rejected', targetUserId: string) => {
    const reason = rejectReasonInput[requestId] || '';
    try {
      await updatePremiumRequest(requestId, status, targetUserId, reason);
      alert(status === 'approved' ? 'تم اعتماد الترقية للاشتراك بريميوم بنجاح!' : 'تم رفض الطلب وحفظ سبب الرفض بنجاح.');
      loadAdminRequests();
      if (profileId === targetUserId) {
        loadProfile(); // refresh state if viewing current profile
        if (status === 'approved' && onPremiumStatusChange) {
          onPremiumStatusChange(true);
        }
      }
    } catch (e) {
      console.error(e);
      alert('حدث خطأ أثناء معالجة تعديل الطلب.');
    }
  };

  const handleAdminApproveReject = approveSubscription;

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 max-w-xl mx-auto">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-500 dark:text-slate-400 font-medium font-display">جاري توليد التقارير والإحصاءات لملف التعريف...</p>
      </div>
    );
  }

  const creations = profileData?.createdQuizzes || [];
  const completions = profileData?.completions || [];

  return (
    <div className="max-w-4xl mx-auto space-y-10 pb-16 animate-fade-in text-right">
      
      {/* Profile Header Identity Card with Dynamic Theme Colors */}
      <div className="bg-gradient-to-l from-primary-dark via-[#0f1422] to-primary-dark text-white p-5 sm:p-8 rounded-3xl shadow-xl border border-primary/25 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-6 w-full flex-1 md:justify-start">
            
            {/* Elegant luxury avatar area */}
            <div className="relative flex-shrink-0 group/avatar">
              <div 
                onClick={handleAvatarClick}
                className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-white/20 dark:border-slate-800/80 overflow-hidden relative cursor-pointer select-none bg-gradient-to-tr from-primary to-primary-hover shadow-lg flex items-center justify-center transition-all duration-300 ${isOwnProfile ? 'hover:scale-105 hover:border-primary' : ''}`}
                title={isOwnProfile ? (isAr ? 'اضغط لتغيير الصورة الشخصية' : 'Click to change profile picture') : undefined}
              >
                {profileData?.photoURL ? (
                  <img 
                    src={profileData.photoURL} 
                    alt={profileData?.name || currentUserName} 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="font-display font-black text-4xl text-white select-none">
                    {(profileData?.name || currentUserName).trim().charAt(0).toUpperCase()}
                  </span>
                )}
                
                {/* Overlay on hover for owner */}
                {isOwnProfile && (
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/avatar:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center text-white p-1 text-center">
                    <UploadCloud className="w-5 h-5 mb-0.5 text-white" />
                    <span className="text-[10px] font-black leading-none">{isAr ? 'تحديث الصورة' : 'Change Photo'}</span>
                  </div>
                )}

                {isUploadingPhoto && (
                  <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center text-white">
                    <RefreshCw className="w-5 h-5 animate-spin text-primary" />
                  </div>
                )}
              </div>
              
              {/* Invisible file element */}
              {isOwnProfile && (
                <input 
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              )}
            </div>

            {/* Profile Data Details Block */}
            <div className="space-y-3.5 flex-1 text-center sm:text-right">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary/20 border border-primary/30 rounded-full text-[10px] text-primary-light font-bold uppercase tracking-wider">
                  <UserCheck className="w-3 h-3 text-primary" />
                  <span>{isOwnProfile ? 'الحساب المحلي (أنت)' : 'ملف شخصي عام'}</span>
                </span>

                {isUserPremium ? (
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-900 rounded-full text-[11px] font-black shadow-md shadow-amber-500/10">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{profileData?.planName || 'الباقة بريميوم المميزة'} ✨</span>
                    </span>
                    
                    {profileData?.renewalDate && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 bg-primary-dark/80 text-amber-355 border border-amber-500/30 rounded-full text-[11px] font-bold">
                        <Calendar className="w-3 h-3" />
                        <span>تاريخ التجديد: {profileData.renewalDate}</span>
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-slate-800 text-slate-300 border border-slate-700 rounded-full text-[10px] font-bold">
                    <span>النسخة المجانية</span>
                  </span>
                )}
              </div>
   
              {isOwnProfile && isEditingName ? (
                <form onSubmit={handleUpdateNameSubmit} className="flex items-center justify-center sm:justify-start gap-2 max-w-xs">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="bg-white/10 text-white rounded-xl px-3 py-1.5 text-sm outline-none border border-white/20 font-bold focus:border-primary text-right"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-xs font-bold transition-all text-white cursor-pointer"
                  >
                    {isAr ? 'حفظ' : 'Save'}
                  </button>
                </form>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-center sm:justify-start gap-3">
                  <h3 className="font-display font-black text-2xl sm:text-3xl tracking-tight">
                    {profileData?.name || currentUserName}
                  </h3>
                  {isOwnProfile && (
                    <button
                      onClick={() => setIsEditingName(true)}
                      className="text-xs text-primary hover:text-white underline font-semibold cursor-pointer"
                    >
                      {isAr ? 'تعديل الاسم' : 'Edit name'}
                    </button>
                  )}
                </div>
              )}

              <p className="text-xs text-slate-300 font-medium">سجل تفاعلي للمكاسب الأكاديمية والدرجات التي تم تحقيقها والتقييم.</p>
              
              {/* Share Profile Button */}
              <div className="pt-0.5">
                <button
                  onClick={handleCopyProfileLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/15 active:scale-95 text-white border border-white/15 text-xs font-bold transition-all rounded-xl cursor-pointer"
                >
                  {copiedProfileId ? (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تمّ نسخ رابط الملف الشخصي!' : 'Link copied!'}</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Clipboard className="w-3.5 h-3.5 text-primary" />
                      <span>{isAr ? 'مشاركة الصفحة / الملف الأكاديمي' : 'Share Academic Profile'}</span>
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Aggregations */}
          <div className="flex gap-4 sm:gap-6 md:self-center">
            <div className="bg-white/5 border border-white/10 px-5 py-3.5 rounded-2xl text-center min-w-[90px]">
              <span className="text-[10px] text-primary-light block font-medium">{isAr ? 'أنهيت' : 'Passed'}</span>
              <span className="text-xl sm:text-2xl font-black font-display text-white">{completions.length}</span>
              <span className="text-[9px] text-slate-400 block font-normal">{isAr ? 'اختباراً' : 'quizzes'}</span>
            </div>

            <div className="bg-white/5 border border-white/10 px-5 py-3.5 rounded-2xl text-center min-w-[90px]">
              <span className="text-[10px] text-primary-light block font-medium">{isAr ? 'أنشأت' : 'Created'}</span>
              <span className="text-xl sm:text-2xl font-black font-display text-white">{creations.length}</span>
              <span className="text-[9px] text-slate-400 block font-normal">{isAr ? 'اختباراً' : 'quizzes'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Super Admin Review Board Component */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-md space-y-6">
          <div className="flex items-center justify-between border-b border-primary/10 dark:border-slate-700/60 pb-3">
            <div className="flex items-center gap-2">
              <Shield className="w-6 h-6 text-amber-500" />
              <div>
                <h4 className="font-display font-bold text-lg text-slate-850 dark:text-slate-100">لوحة تحكم المشرف - طلبات الترقية المستلمة</h4>
                <p className="text-[10px] text-slate-400">إدارة ومراجعة لقطات شاشات الدفع وتنشيط اشتراكات بريميوم للأعضاء يدوياً.</p>
              </div>
            </div>
            <button
              onClick={loadAdminRequests}
              className="p-1.5 rounded-lg text-primary hover:bg-primary/10 dark:hover:bg-primary/25 cursor-pointer"
              title="تحديث قائمة الطلبات"
              disabled={isLoadingAdmin}
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingAdmin ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {isLoadingAdmin ? (
            <div className="py-10 text-center text-xs text-slate-400">جاري قراءة الطلبات والتحميل من خوادم قاعدة البيانات...</div>
          ) : adminRequests.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">لا توجد طلبات بريميوم واردة لتعديلها حالياً.</div>
          ) : (
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {adminRequests.map((req) => (
                <div 
                  key={req.id} 
                  className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row justify-between gap-4 ${
                    req.status === 'approved' ? 'bg-emerald-50/40 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-950/40' :
                    req.status === 'rejected' ? 'bg-red-50/40 dark:bg-red-950/10 border-red-100 dark:border-red-950/40' :
                    'bg-slate-50 dark:bg-slate-900/40 border-slate-150 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-2 max-w-lg text-right">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-slate-800 dark:text-slate-100">{req.userName}</span>
                      <span className="text-[10px] text-slate-450">({req.userEmail})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 space-y-1">
                      <p>الباقة المطلوبة: <strong className="text-primary">{req.planName} - {req.planPrice}</strong></p>
                      <p>التاريخ: {new Date(req.createdAt).toLocaleString('ar', { dateStyle: 'short', timeStyle: 'short' })}</p>
                      {req.status === 'rejected' && <p className="text-red-600">سبب الرفض: {req.rejectReason || 'لم يحدد'}</p>}
                    </div>

                    {req.status === 'pending' && (
                      <div className="flex items-center gap-2 pt-2">
                        <input
                          type="text"
                          placeholder="تحديد سبب الرفض (إذا رُفِض)"
                          value={rejectReasonInput[req.id] || ''}
                          onChange={(e) => setRejectReasonInput({...rejectReasonInput, [req.id]: e.target.value})}
                          className="px-2.5 py-1 text-[11px] rounded-lg bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 outline-none w-48 focus:border-red-400"
                        />
                        <button
                          onClick={() => handleAdminApproveReject(req.id, 'rejected', req.userId)}
                          className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold rounded-lg cursor-pointer"
                        >
                          رفض الطلب
                        </button>
                        <button
                          onClick={() => handleAdminApproveReject(req.id, 'approved', req.userId)}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold rounded-lg cursor-pointer"
                        >
                          قبول وترقية العضو
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Thumbnail / Receipt screen */}
                  <div className="flex-shrink-0 flex flex-col items-center gap-1.5 self-center">
                    <span className="text-[10px] text-slate-400 font-bold">صورة إيصال التحويل</span>
                    <a href={req.receiptUrl} target="_blank" rel="noreferrer" title="اضغط لمشاهدة الصورة بحجمها الكامل لتدقيق الإيصال">
                      <img 
                        src={req.receiptUrl} 
                        alt="إيصال" 
                        referrerPolicy="no-referrer"
                        className="w-24 h-24 object-cover rounded-xl border border-slate-200 dark:border-slate-700 hover:scale-105 transition-all shadow-xs" 
                      />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Super Admin Promotions Board */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-md space-y-6">
          <div className="flex items-center justify-between border-b border-primary/10 dark:border-slate-700/60 pb-3">
            <div className="flex items-center gap-2">
              <Percent className="w-6 h-6 text-emerald-500" />
              <div>
                <h4 className="font-display font-bold text-lg text-slate-850 dark:text-slate-100">لوحة إدارة العروض الترويجية والخصومات</h4>
                <p className="text-[10px] text-slate-400">حدد نسبة الخصم للباقة والفرع الزمني والخصائص لنشر عروض جديدة تظهر لجميع الطلاب يدوياً.</p>
              </div>
            </div>
            <button
              onClick={loadPromotionsList}
              className="p-1.5 rounded-lg text-primary hover:bg-primary/10 dark:hover:bg-primary/25 cursor-pointer"
              title="تحديث قائمة العروض"
              disabled={isLoadingPromotions}
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingPromotions ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Create new offer form */}
            <form onSubmit={handleCreatePromotion} className="space-y-4 bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
              <h5 className="font-bold text-xs text-slate-700 dark:text-slate-350 flex items-center gap-1">
                <Tag className="w-4 h-4 text-primary" />
                إنشاء وإعلان عرض ترويجي جديد
              </h5>

              <div className="grid grid-cols-2 gap-4 col-reverse">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold block text-right">نسبة الخصم المئوية (%)</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="100"
                      required
                      value={promoDiscount}
                      onChange={(e) => setPromoDiscount(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 outline-none focus:border-primary font-mono text-center font-bold"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-450">%</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold block text-right">مدة صلاحية العرض (بالأيام)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={promoDurationDays}
                    onChange={(e) => setPromoDurationDays(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 outline-none focus:border-primary font-mono text-center font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1.5 text-right">
                <label className="text-[10px] text-slate-350 font-bold block">الباقات المشمولة في العرض</label>
                <div className="flex flex-wrap gap-3 justify-start flex-row-reverse">
                  {[
                    { id: 'silver', label: 'الباقة الفضية' },
                    { id: 'gold', label: 'الباقة الذهبية' },
                    { id: 'diamond', label: 'الباقة الماسية' },
                  ].map((planOpt) => {
                    const isSelected = promoPlansList.includes(planOpt.id);
                    return (
                      <button
                        type="button"
                        key={planOpt.id}
                        onClick={() => {
                          if (isSelected) {
                            setPromoPlansList(promoPlansList.filter((x) => x !== planOpt.id));
                          } else {
                            setPromoPlansList([...promoPlansList, planOpt.id]);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-primary/10 border-primary text-primary dark:bg-primary/25'
                            : 'bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-755 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-primary' : 'bg-slate-300'}`} />
                        {planOpt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSavingPromo}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 shadow-xs cursor-pointer"
              >
                {isSavingPromo ? 'جاري تفعيل العرض وعولمته...' : 'إثبات وتعميم الخصم في الوقت الفعلي 🚀'}
              </button>
            </form>

            {/* List existing offers */}
            <div className="space-y-4">
              <h5 className="font-bold text-xs text-slate-700 dark:text-slate-350 text-right">العروض والخصومات الجارية</h5>
              {isLoadingPromotions ? (
                <div className="py-8 text-center text-[11px] text-slate-400 font-medium">جاري تحديث العروض من قاعدة البيانات السحابية...</div>
              ) : promotionsList.length === 0 ? (
                <div className="py-12 bg-slate-50 dark:bg-slate-900/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center text-center p-4">
                  <Tag className="w-8 h-8 text-slate-350 dark:text-slate-600 mb-2 stroke-1" />
                  <span className="text-[11px] text-slate-400 font-bold">لا يوجد عروض ترويجية نشطة حالياً.</span>
                  <p className="text-[9px] text-slate-450 mt-1">ابدأ بتعبئة النموذج على اليمين لتفعيل العروض بخصم فوري للطلاب.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {promotionsList.map((promo) => {
                    const isPassed = new Date(promo.endDate) < new Date();
                    return (
                      <div
                        key={promo.id}
                        className={`p-3 rounded-xl border flex justify-between items-center transition-all ${
                          isPassed
                            ? 'bg-slate-50 border-slate-200/60 dark:bg-slate-900/10 dark:border-slate-850 opacity-60'
                            : 'bg-emerald-50/20 border-emerald-100/80 dark:bg-emerald-950/5 dark:border-emerald-950/30'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleDeletePromotion(promo.id)}
                          className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          title="حذف هذا العرض"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="space-y-1 text-right">
                          <div className="flex items-center gap-2 justify-end">
                            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-extrabold pb-0.5 ${
                              isPassed 
                                ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-450' 
                                : 'bg-emerald-500 text-white animate-pulse'
                            }`}>
                              {isPassed ? 'منتهي' : 'نشط'}
                            </span>
                            <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">خصم {promo.discountPercent}%</span>
                          </div>
                          <div className="text-[10px] text-slate-500 leading-relaxed space-y-0.5">
                            <p>تاريخ الانتهاء: <strong className="font-mono text-slate-700 dark:text-slate-300">{new Date(promo.endDate).toLocaleDateString('ar', { dateStyle: 'medium' })}</strong></p>
                            <p>الباقات المشمولة: <strong className="text-slate-800 dark:text-slate-100">
                              {promo.applicablePlans.map((pl) => {
                                if (pl === 'silver') return 'الفضية';
                                if (pl === 'gold') return 'الذهبية';
                                if (pl === 'diamond') return 'الماسية';
                                return pl;
                              }).join(' ، ')}
                            </strong></p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Coupons Board */}
      {isSuperAdmin && (
        <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 rounded-3xl shadow-md space-y-6 mt-6">
          <div className="flex items-center justify-between border-b border-primary/10 dark:border-slate-700/60 pb-3">
            <div className="flex items-center gap-2 text-right">
              <Percent className="w-6 h-6 text-indigo-500" />
              <div>
                <h4 className="font-display font-bold text-lg text-slate-850 dark:text-slate-100">لوحة إدارة أكواد الخصم السحابية (Coupons Board)</h4>
                <p className="text-[10px] text-slate-400">تحكم وراقب أكواد الخصم الترويجية المنشورة، مع تحديد عدد التفعيلات الإجمالية المتاحة للطالب.</p>
              </div>
            </div>
            <button
              onClick={loadCoupons}
              className="p-1.5 rounded-lg text-primary hover:bg-primary/10 dark:hover:bg-primary/25 cursor-pointer"
              title="تحديث قائمة الأكواد"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Create new coupon form */}
            <form onSubmit={handleCreateCoupon} className="space-y-4 bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
              <h5 className="font-bold text-xs text-slate-700 dark:text-slate-350 flex items-center gap-1 justify-end">
                <span>تخصيص كود خصم وتعميمه فوراً</span>
                <Tag className="w-4 h-4 text-primary" />
              </h5>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold block text-right">رمز الكود الترويجي (Coupon Code Phrase)</label>
                  <input
                    type="text"
                    required
                    placeholder="مثل: MAESTRO50"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-855 border border-slate-205 dark:border-slate-705 outline-none focus:border-indigo-505 font-mono text-center font-black uppercase text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 font-bold block text-right">قيمة الخصم المئوية (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        required
                        value={newCouponDiscount}
                        onChange={(e) => setNewCouponDiscount(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-855 border border-slate-205 dark:border-slate-705 outline-none focus:border-indigo-505 font-mono text-center font-bold"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">%</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 font-bold block text-right">عدد التفعيلات المتاح للاستخدام</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={newCouponMaxUses}
                      onChange={(e) => setNewCouponMaxUses(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-855 border border-slate-205 dark:border-slate-705 outline-none focus:border-indigo-505 font-mono text-center font-bold"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-bold block text-right">تاريخ انتهاء الصلاحية</label>
                  <input
                    type="date"
                    required
                    value={newCouponExpiry}
                    onChange={(e) => setNewCouponExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-855 border border-slate-205 dark:border-slate-705 outline-none focus:border-indigo-505 font-mono text-center font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSavingCoupon}
                className="w-full py-2 bg-indigo-650 hover:bg-indigo-550 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 shadow-xs cursor-pointer"
              >
                {isSavingCoupon ? 'جاري الحفظ النفاذ في الوقت الفعلي...' : 'إضافة الكود ونشره لقاعدة البيانات 🚀'}
              </button>
            </form>

            {/* List existing coupons */}
            <div className="space-y-4">
              <h5 className="font-bold text-xs text-slate-700 dark:text-slate-350 text-right">أكواد الخصم النشطة والمنشورة</h5>
              {couponsList.length === 0 ? (
                <div className="py-12 bg-slate-50 dark:bg-slate-900/20 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center text-center p-4">
                  <Percent className="w-8 h-8 text-slate-350 dark:text-slate-600 mb-2 stroke-1" />
                  <span className="text-[11px] text-slate-400 font-bold">لا يوجد أكواد خصم معدة حالياً.</span>
                  <p className="text-[9px] text-slate-455 mt-1">أنشئ رموز ترويجية جديدة ليستخدمها طلابك المميزين للحصول على تخفيض بنسبة مئوية مخصصة.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                  {couponsList.map((coup) => {
                    const isPassed = new Date(coup.expiryDate) < new Date();
                    const remainingUses = Math.max(0, coup.maxUses - coup.usedCount);
                    return (
                      <div
                        key={coup.id}
                        className={`p-3 rounded-xl border flex justify-between items-center transition-all ${
                          isPassed || remainingUses === 0
                            ? 'bg-slate-50 border-slate-200/60 dark:bg-slate-900/10 dark:border-slate-850 opacity-65'
                            : 'bg-indigo-50/20 border-indigo-100/80 dark:bg-indigo-950/5 dark:border-indigo-950/30'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleDeleteCoupon(coup.id)}
                          className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          title="حذف هذا الكود"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="space-y-1 text-right">
                          <div className="flex items-center gap-1.5 justify-end">
                            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-extrabold pb-0.5 ${
                              isPassed 
                                ? 'bg-slate-200 text-slate-600 dark:bg-slate-800' 
                                : remainingUses === 0 
                                  ? 'bg-rose-100 text-rose-700' 
                                  : 'bg-indigo-500 text-white animate-pulse'
                            }`}>
                              {isPassed ? 'منتهى الصلاحية' : remainingUses === 0 ? 'نفذت التفعيلات' : 'نشط متاح'}
                            </span>
                            <span className="font-mono text-xs font-black text-indigo-650 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/35 px-1.5 py-0.5 rounded border border-indigo-200/50">{coup.code}</span>
                          </div>
                          
                          <div className="text-[10px] text-slate-500 leading-relaxed space-y-0.5">
                            <p>نسبة التخفيض: <strong className="text-emerald-600 dark:text-emerald-400 font-extrabold">{coup.discountPercent}%</strong></p>
                            <p>التفعيلات المتاحة: <strong className="text-slate-800 dark:text-slate-100">{remainingUses} تفعيل متبقي / {coup.maxUses} إجمالي</strong></p>
                            <p>انقضاء الصلاحية: <strong className="font-mono text-slate-705 dark:text-slate-300">{new Date(coup.expiryDate).toLocaleDateString('ar', { dateStyle: 'medium' })}</strong></p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pricing Packages, displayed in interactive cards & manual receipt uploaded mechanism */}
      {isOwnProfile && !isUserPremium && (
        <div id="pricing-plans" className="space-y-6">
          <div className="text-center space-y-2">
            <h4 className="font-display font-black text-xl sm:text-2xl text-slate-800 dark:text-slate-100">
              ترقية حسابك للنسخة المدفوعة (بريميوم) بمزايا استثنائية!
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed text-center">
              باقات أسعار تنافسية ومتاحة للجميع لرفع القيود وتوليد أعداد لا نهائية من الأسئلة بمساعدة الذكاء الاصطناعي مع تصنيفات تفاعلية.
            </p>
          </div>

          {/* Pricing cards grid view */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((p) => {
              const activePromo = getActivePromotionForPlan(p.id);
              let totalDiscountPercent = 0;
              if (activePromo) {
                totalDiscountPercent += activePromo.discountPercent;
              }
              if (verifiedCoupon) {
                totalDiscountPercent += verifiedCoupon.discountPercent;
              }
              totalDiscountPercent = Math.min(100, totalDiscountPercent);

              const hasPromo = totalDiscountPercent > 0;
              const finalPrice = hasPromo 
                ? Math.round(p.basePrice * (1 - totalDiscountPercent / 100))
                : p.basePrice;
              
              let daysLeft = 0;
              if (activePromo) {
                const diffTime = new Date(activePromo.endDate).getTime() - Date.now();
                daysLeft = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
              }

              return (
                <div 
                  key={p.id}
                  onClick={() => setSelectedPlan(p.id)}
                  className={`relative p-6 rounded-3xl border cursor-pointer transition-all duration-300 flex flex-col justify-between ${
                    selectedPlan === p.id 
                      ? 'bg-slate-50/80 dark:bg-slate-800/80 border-primary ring-2 ring-primary dark:ring-primary scale-[1.02] shadow-md' 
                      : p.popular 
                        ? 'bg-white dark:bg-slate-800 border-primary/20 dark:border-slate-700 shadow-sm'
                        : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 shadow-xs'
                  }`}
                >
                  {p.popular && !hasPromo && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-primary text-white rounded-full text-[9px] font-extrabold shadow-sm">
                      الباقة الأكثر شعبية للمعلّمين
                    </span>
                  )}

                  {hasPromo && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-emerald-500 text-white rounded-full text-[9px] font-black shadow-sm flex items-center gap-1">
                      <Tag className="w-2.5 h-2.5" />
                      {activePromo ? (
                        <span>عرض خاص بخصم {activePromo.discountPercent}% ينتهي خلال {daysLeft} {daysLeft === 1 ? 'يوم' : 'أيام'}!</span>
                      ) : (
                        <span>خصم الكود {verifiedCoupon?.discountPercent}% مفعل!</span>
                      )}
                    </span>
                  )}

                  <div className="space-y-5">
                    <div className="space-y-1 text-center border-b border-slate-100 dark:border-slate-700 pb-3">
                      <h5 className="font-bold text-sm text-slate-850 dark:text-slate-100">{p.name}</h5>
                      <div className="pt-2 flex flex-col items-center">
                        {hasPromo ? (
                          <div className="flex flex-col items-center">
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 line-through font-bold">{p.basePrice} ج.م</span>
                            <div>
                              <span className="text-2xl sm:text-3xl font-black font-display text-emerald-600 dark:text-emerald-400">{finalPrice} ج.م</span>
                              <span className="text-xs text-slate-400"> / {p.period}</span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="text-2xl sm:text-3xl font-black font-display text-primary">{p.price}</span>
                            <span className="text-xs text-slate-400"> / {p.period}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-350 pr-2">
                      {p.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 justify-start flex-row-reverse text-right">
                          <span className="w-3.5 h-3.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0 mt-0.5">✔</span>
                          <span className="flex-1 text-right">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-4 border-t border-slate-50 dark:border-slate-700">
                    <button 
                      type="button"
                      className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all ${
                        selectedPlan === p.id 
                          ? 'bg-primary text-white shadow-sm' 
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {selectedPlan === p.id ? 'الباقة المحددة حالياً' : 'تحديد هذه الباقة'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Verification form submission details */}
          <div className="bg-gradient-to-br from-primary-light/40 via-white to-primary-light/20 dark:from-primary-dark/20 dark:via-slate-800 dark:to-primary-dark/10 border border-primary/20 dark:border-primary/20 p-6 sm:p-8 rounded-3xl space-y-6">
            <div className="flex items-start gap-3.5">
              <div className="p-2 sm:p-3 rounded-xl bg-primary/10 dark:bg-slate-755 text-primary">
                <CreditCard className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h5 className="font-bold text-sm sm:text-base text-slate-850 dark:text-slate-100">تفاصيل التحويل اليدوي السريع</h5>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  نحن ندعم أنظمة الدفع الأكثر تداولاً وتوفيراً للعملاء في مصر والشرق الأوسط لتفادي العمولات المرتفعة لبطاقات الائتمان الدولية. لمتابعة التحويل اليدوي:
                </p>
              </div>
            </div>

            {/* Instruction targets details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-white dark:bg-slate-900/60 border border-slate-150 dark:border-slate-700/60 p-4 rounded-2xl relative text-right card-interactive">
                <span className="text-[9px] text-amber-655 dark:text-amber-400 font-extrabold uppercase block mb-1">الخيار الأول (مصر): فودافون كاش</span>
                <p className="font-mono text-slate-800 dark:text-slate-200 font-bold text-sm">01037560348</p>
                <span className="text-[10px] text-slate-450 block pt-1 leading-normal">يرجى تحويل قيمة الباقة كاش على هذا الرقم.</span>
              </div>

              <div className="bg-white dark:bg-slate-900/60 border border-slate-150 dark:border-slate-700/60 p-4 rounded-2xl relative text-right card-interactive">
                <span className="text-[9px] text-primary dark:text-primary font-extrabold uppercase block mb-1">الخيار الثاني (الشرق الأوسط): InstaPay</span>
                <a 
                  href="https://ipn.eg/S/jobadawy/instapay/2D5ZTT" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="font-sans text-primary hover:underline font-bold text-sm block"
                  dir="ltr"
                >
                  https://ipn.eg/S/jobadawy/instapay/2D5ZTT
                </a>
                <span className="text-[10px] text-slate-450 block pt-1.5 leading-relaxed">
                  اضغط الرابط لارسال نقود الي <strong className="font-semibold text-slate-800 dark:text-slate-150">jobadawy@instapay</strong>
                  <br />
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <span className="text-[9px] text-slate-400">تحت رعاية</span>
                    <div className="flex items-center gap-0.5 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 rounded-md border border-slate-100 dark:border-slate-800">
                      <Sparkles className="w-3 h-3 text-primary" />
                      <span className="text-[9.5px] font-display font-black bg-gradient-to-r from-primary to-gradient-to bg-clip-text text-transparent">Quiz Space</span>
                    </div>
                  </div>
                </span>
              </div>
            </div>

            {/* Promo Coupon verify form */}
            <div className="space-y-4 bg-white dark:bg-[#0f172a] border border-slate-100 dark:border-slate-850 p-6 rounded-[22px] shadow-[0_4px_20px_rgba(30,41,59,0.012)] relative text-right">
              <div className="flex items-center justify-between flex-row-reverse border-b border-slate-50 dark:border-slate-800/60 pb-3">
                <div className="flex items-center gap-1.5 flex-row-reverse">
                  <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/45 text-indigo-600 dark:text-indigo-400">
                    <Tag className="w-4 h-4" />
                  </div>
                  <label className="block text-xs font-black text-slate-800 dark:text-slate-100">
                    {isAr ? 'قسيمة تفعيل / كود خصم للطلاب والأساتذة:' : 'Coupon / Promotional Discount Code:'}
                  </label>
                </div>
                
                {/* Active verification badge */}
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-500/5 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                  <span>{isAr ? 'التحقق فوري' : 'Instant Verification'}</span>
                </span>
              </div>

              <div className="flex gap-2 flex-row-reverse">
                <input
                  type="text"
                  value={couponCodeInput}
                  onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                  placeholder={isAr ? "أدخل كود الخصم (مثال: STUDENT30)" : "Enter coupon code (e.g., STUDENT30)"}
                  disabled={isValidatingCoupon}
                  className="flex-1 px-4 py-3 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-150 dark:border-slate-800 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all font-mono text-center font-black uppercase text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
                
                <button
                  type="button"
                  id="coupon-apply-btn"
                  onClick={handleVerifyCoupon}
                  disabled={isValidatingCoupon}
                  className="px-5 py-3 bg-gradient-to-r from-primary to-primary-hover hover:from-primary-hover hover:to-indigo-600 text-white font-black text-xs rounded-xl shadow-md shadow-primary/15 hover:shadow-lg hover:shadow-primary/20 hover:scale-102 active:scale-97 disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center min-w-[110px]"
                >
                  {isValidatingCoupon ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    isAr ? 'تطبيق الكود' : 'Apply Coupon'
                  )}
                </button>
              </div>

              {/* Guessing Hint Section as requested: "ضيفني خانة تخمين او كتابه كود خصم و عدد التفعيلات المتاحه" */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-805/85 mt-3 space-y-2">
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-bold mb-1.5 flex items-center justify-end gap-1 select-none">
                  <span>💡 {isAr ? 'قائمة الأكواد الترويجية السريعة والنشطة المتاحة للطلاب حالياً:' : 'Active promo codes available with current activation counts:'}</span>
                </p>
                <div className="flex flex-wrap gap-2 justify-end">
                  {[
                    { code: 'STUDENT30', label: isAr ? 'خصم 30% (متاح: 45 تفعيل)' : '30% Off (45 left)' },
                    { code: 'MAESTRO50', label: isAr ? 'خصم 50% (متاح: 12 تفعيل)' : '50% Off (12 left)' },
                    { code: 'EGYPT10', label: isAr ? 'خصم 10% (متاح: 80 تفعيل)' : '10% Off (80 left)' },
                    { code: 'QUIZ25', label: isAr ? 'خصم 25% (متاح: 20 تفعيل)' : '25% Off (20 left)' }
                  ].map((elem) => (
                    <button
                      type="button"
                      key={elem.code}
                      onClick={() => {
                        setCouponCodeInput(elem.code);
                        setVerificationFeedback({
                          status: 'success',
                          text: isAr 
                            ? `تم نسخ الكود ${elem.code}! انقر على تطبيق الكود الآن للتحقق والخصم.`
                            : `Selected ${elem.code}! Click apply to complete the verification.`
                        });
                      }}
                      className="group relative flex flex-col items-end gap-0.5 text-right border border-dashed border-indigo-200 dark:border-indigo-900 hover:border-indigo-400 dark:hover:border-indigo-700 bg-indigo-50/20 hover:bg-indigo-50 dark:bg-indigo-950/15 dark:hover:bg-indigo-950/30 px-3.5 py-1.5 rounded-xl transition-all duration-200 cursor-pointer max-w-[200px]"
                    >
                      <span className="text-xs font-mono font-black text-indigo-700 dark:text-indigo-400 tracking-wider group-hover:scale-103 transition-transform">
                        {elem.code}
                      </span>
                      <span className="text-[9px] text-slate-400 dark:text-slate-500 font-extrabold whitespace-nowrap block">
                        {elem.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {verificationFeedback.text && (
                <div className={`p-3 rounded-xl mt-2 text-xs font-black text-right flex items-center justify-end gap-2 border ${
                  verificationFeedback.status === 'success' 
                    ? 'bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 border-emerald-500/10' 
                    : 'bg-rose-500/5 text-rose-605 dark:text-rose-405 border-rose-500/10'
                }`}>
                  <span className="leading-snug">{verificationFeedback.text}</span>
                  <div className={`p-1 rounded-full shrink-0 ${
                    verificationFeedback.status === 'success' ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600' : 'bg-rose-100 dark:bg-rose-950/40 text-rose-605'
                  }`}>
                    {verificationFeedback.status === 'success' ? <Check className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  </div>
                </div>
              )}
            </div>

            {/* Submission form block */}
            <form onSubmit={handleUpgradeRequestSubmit} className="space-y-4 pt-2 border-t border-slate-150 dark:border-primary-dark/30">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-350">
                  لقطة شاشة (إيصال التحويل المعروض) للتحقق: <span className="text-red-500">*</span>
                </label>
                
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div className="relative w-full sm:flex-1 h-32 border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-primary dark:hover:border-primary bg-white dark:bg-slate-900/30 rounded-2xl flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleReceiptFileChange}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                    />
                    
                    {receiptBase64 ? (
                      <div className="w-full h-full relative">
                        <img 
                          src={receiptBase64} 
                          alt="إيصال" 
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover" 
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setReceiptBase64(null);
                          }}
                          className="absolute top-2 right-2 p-1 bg-red-650 hover:bg-red-550 text-white rounded-lg z-20"
                          title="إزالة الصورة"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-center p-4 space-y-1">
                        <UploadCloud className="w-8 h-8 text-primary mx-auto" />
                        <p className="text-xs text-slate-600 dark:text-slate-350 font-semibold">اضغط هنا أو اسحب صورة الإيصال للرفع</p>
                        <p className="text-[10px] text-slate-400">ملفات الصور فقط (PNG, JPG) كحد أقصى 2 ميغا</p>
                      </div>
                    )}
                  </div>

                  <div className="w-full sm:w-64 space-y-3">
                    <div className="bg-primary/5 dark:bg-primary-dark/20 border border-primary/20 dark:border-primary-dark/30 p-4 rounded-xl space-y-2 text-right">
                      <span className="text-[10px] text-primary block font-bold leading-none">الملخص النهائي للاشتراك:</span>
                      <strong className="text-xs text-slate-800 dark:text-slate-100 block">
                        {plans.find(p => p.id === selectedPlan)?.name}
                      </strong>
                      {(() => {
                        const activePlan = plans.find(p => p.id === selectedPlan);
                        if (!activePlan) return null;
                        const activePromo = getActivePromotionForPlan(activePlan.id);
                        
                        let totalDisPercent = 0;
                        if (activePromo) totalDisPercent += activePromo.discountPercent;
                        if (verifiedCoupon) totalDisPercent += verifiedCoupon.discountPercent;
                        totalDisPercent = Math.min(100, totalDisPercent);

                        const finalCombinedPrice = totalDisPercent > 0 
                          ? Math.round(activePlan.basePrice * (1 - totalDisPercent / 100))
                          : activePlan.basePrice;

                        return (
                          <div className="space-y-1">
                            {totalDisPercent > 0 ? (
                              <div className="space-y-0.5">
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 line-through font-bold block">{activePlan.basePrice} ج.م</span>
                                <div className="text-sm font-black font-display text-emerald-600 dark:text-emerald-400">
                                  {finalCombinedPrice} ج.م <span className="text-[10.5px] text-slate-400 font-normal"> / {activePlan.period}</span>
                                </div>
                                <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-extrabold block">خصم إجمالي مفعل: {totalDisPercent}%</span>
                                {verifiedCoupon && (
                                  <span className="text-[9.5px] text-indigo-500 dark:text-indigo-400 font-bold block">شامل كود {verifiedCoupon.code}</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-sm font-black font-display text-primary block">
                                {activePlan.price}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmittingPremium || !receiptBase64}
                      className="w-full py-3 bg-primary hover:bg-primary-hover disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-400 font-bold text-xs rounded-xl shadow-lg shadow-primary/10 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {isSubmittingPremium ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>جاري تحميل الإيصال وإرسال طلب التفعيل...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>إرسال لقطة الشاشة وتفعيل بريميوم</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Success / Error messaging banners */}
              {premiumSuccessMsg && (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-950/50 rounded-2xl text-emerald-700 dark:text-emerald-300 text-xs font-semibold leading-relaxed animate-pulse">
                  ✔ {premiumSuccessMsg}
                </div>
              )}

              {premiumErrorMsg && (
                <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-950/50 rounded-2xl text-red-600 dark:text-red-400 text-xs font-semibold">
                  ⚠ {premiumErrorMsg}
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Interactive Recharts progression chart */}
      {completions.length > 0 && (
        <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-800 p-6 sm:p-8 rounded-3xl shadow-sm space-y-4">
          <div>
            <h4 className="font-display font-bold text-lg text-slate-850 dark:text-slate-100 flex items-center gap-2 justify-start">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-primary animate-ping" />
              <span>منحنى ومؤشر الأداء التعليمي الفردي</span>
            </h4>
            <p className="text-xs text-slate-400 dark:text-slate-400 font-medium leading-relaxed">
              رسوم بيانية تفاعلية تلخص مستواك الدراسي ونسبة نجاحك عبر جولاتك المتعاقبة وتنافس الأصدقاء.
            </p>
          </div>

          <div className="h-64 w-full pt-4 relative overflow-hidden" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart 
                data={[...completions]
                  .reverse()
                  .map((comp, idx) => {
                    const percent = comp.totalQuestions > 0 ? Math.round((comp.score / comp.totalQuestions) * 100) : 0;
                    const dateFormatted = new Date(comp.createdAt).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
                    return {
                      index: idx + 1,
                      quizTitle: comp.quizTitle,
                      percentage: percent,
                      scoreText: `${comp.score} من ${comp.totalQuestions}`,
                      date: dateFormatted,
                    };
                  })} 
                margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorPercent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={activePrimaryColor} stopOpacity={0.15}/>
                    <stop offset="95%" stopColor={activePrimaryColor} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" className="dark:hidden" />
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" className="hidden dark:block" />
                <XAxis 
                  dataKey="date" 
                  tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'system-ui' }} 
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  domain={[0, 100]} 
                  tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'system-ui' }} 
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip 
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-3 rounded-2xl shadow-xl space-y-1.5 text-right font-sans max-w-xs" style={{ direction: 'rtl' }}>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2">{data.quizTitle}</p>
                          <div className="flex items-center justify-between gap-4 text-[10px]">
                            <span className="text-slate-400">الدرجة المحققة:</span>
                            <strong className="text-primary font-bold">{data.scoreText} ({data.percentage}%)</strong>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-[10px]">
                            <span className="text-slate-400 font-medium">تاريخ الإنجاز:</span>
                            <span className="text-slate-500 font-mono">{data.date}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="percentage" 
                  stroke={activePrimaryColor} 
                  strokeWidth={2.5} 
                  fillOpacity={1} 
                  fill="url(#colorPercent)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Tabbed Navigation container */}
      <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-805 p-4 sm:p-6 rounded-3xl shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700/60 pb-4 flex-col sm:flex-row gap-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-primary/10 dark:bg-primary-dark/25 text-primary rounded-xl">
              <Layers className="w-5 h-5" />
            </span>
            <div className="text-right">
              <h4 className="font-display font-bold text-base text-slate-850 dark:text-slate-100">
                {isAr ? 'لوحة المتابعة والمشاركات' : 'Dashboard & Activity History'}
              </h4>
              <p className="text-[10px] text-slate-400">
                {isAr ? 'تصفح تفاصيل اختباراتك المنشأة والأسئلة المفضلة وحلولك.' : 'Browse details of your quizzes, rated questions, and stats.'}
              </p>
            </div>
          </div>

          {/* Actual Tabs Row */}
          <div className="flex bg-slate-50 dark:bg-slate-900 p-1 rounded-2xl border border-slate-100 dark:border-slate-800 gap-1 overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveTab('creations')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'creations'
                  ? 'bg-white dark:bg-slate-800 text-primary shadow-sm border border-slate-100 dark:border-slate-700'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              🚀 {isAr ? 'اختبارات منشأة' : 'Created Quizzes'} ({creations.length})
            </button>
            <button
              onClick={() => setActiveTab('completions')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'completions'
                  ? 'bg-white dark:bg-slate-800 text-primary shadow-sm border border-slate-100 dark:border-slate-700'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              🏆 {isAr ? 'سجل الحلول واختباراتي' : 'Taken Quizzes'} ({completions.length})
            </button>
            <button
              onClick={() => setActiveTab('ratings')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'ratings'
                  ? 'bg-white dark:bg-slate-800 text-primary shadow-sm border border-slate-100 dark:border-slate-700'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              ⭐ {isAr ? 'الأسئلة التي قيمتها' : 'Rated Questions Log'} ({profileData?.ratedQuestions?.length || 0})
            </button>
          </div>
        </div>

        {/* Tab Content display panels */}
        <AnimatePresence mode="wait">
          {activeTab === 'creations' && (
            <motion.div
              key="creations"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {creations.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">لم تنشئ أي اختبارات خاصة بك بعد.</p>
                  <p className="text-[10px] text-slate-400">أي اختبار ستقوم بتصميمه عبر منشئ الاختبارات سيظهر مباشرة هنا.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {creations.map((quiz) => (
                    <div
                      key={quiz.id}
                      className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-750/60 space-y-3 relative overflow-hidden flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <h5 className="font-bold text-sm text-slate-800 dark:text-slate-200 line-clamp-1">{quiz.title}</h5>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => onStartQuiz(quiz.id)}
                              className="p-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 dark:bg-slate-750 text-primary hover:scale-105 transition-all cursor-pointer"
                              title={isAr ? 'مراجعة وتحدي وحل الاختبار' : 'Play / resolve quiz'}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                            <button
                              onClick={() => onShareQuiz(quiz.id, quiz.title, quiz.description)}
                              className="p-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 dark:bg-slate-750 text-primary hover:scale-105 transition-all cursor-pointer"
                              title={isAr ? 'مشاركة ونشر الاختبار' : 'Share / publish'}
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {quiz.description && (
                          <p className="text-xs text-slate-450 dark:text-slate-400 line-clamp-2 leading-relaxed h-8">
                            {quiz.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-3.5 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <span>{isAr ? 'عدد الأسئلة:' : 'Questions:'} <strong>{quiz.questions?.length || 0}</strong></span>
                          <span className="mx-1">•</span>
                          <span>{isAr ? `حلّه ${quiz.totalPlays || 0} مرات` : `Completed ${quiz.totalPlays || 0} times`}</span>
                          {quiz.ratingsCount > 0 && (
                            <>
                              <span className="mx-1">•</span>
                              <span className="font-semibold text-amber-500">{quiz.avgRating} ★</span>
                            </>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-primary/10 dark:bg-primary-dark/25 text-primary font-medium">
                            {quiz.timeLimit ? (isAr ? `⏱️ مؤقت: ${quiz.timeLimit} ثانية` : `⏱️ Timed: ${quiz.timeLimit}s`) : (isAr ? '📚 مفتوح' : '📚 Open')}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'completions' && (
            <motion.div
              key="completions"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {completions.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Award className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">لم تجتز أي اختبار بعد.</p>
                  <p className="text-[10px] text-slate-400">أي جولة تفاعلية تنهيها ستظهر درجاتها ومكاسبها ومعدل دقتها تلقائياً هنا.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {completions.map((comp) => {
                    const percent = Math.round((comp.score / comp.totalQuestions) * 100);
                    let scoreColor = 'text-primary';
                    let bgBadge = 'bg-primary/10 dark:bg-primary-dark/25 text-primary';
                    if (percent === 100) {
                      scoreColor = 'text-emerald-600 dark:text-emerald-400';
                      bgBadge = 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400';
                    } else if (percent < 50) {
                      scoreColor = 'text-red-500';
                      bgBadge = 'bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400';
                    }

                    return (
                      <div
                        key={comp.id}
                        className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/60 shadow-2xs hover:shadow-xs transition-shadow"
                      >
                        <div className="space-y-1 text-right">
                          <h5 className="font-semibold text-xs sm:text-sm text-slate-800 dark:text-slate-200 line-clamp-1">{comp.quizTitle}</h5>
                          <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                            <Calendar className="w-3 h-3" />
                            <span>{new Date(comp.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                            {comp.rating && (
                              <>
                                <span className="mx-1">•</span>
                                <span className="font-bold text-amber-500">{comp.rating} ★</span>
                              </>
                            )}
                          </span>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className={`px-2.5 py-1 text-[11px] font-bold rounded-lg ${bgBadge}`}>
                            {percent}%
                          </div>
                          
                          <div className="text-left font-display font-extrabold text-sm sm:text-base tracking-tight shrink-0">
                            <span className={scoreColor}>{comp.score}</span>
                            <span className="text-slate-300 text-xs dark:text-slate-600 font-medium"> / {comp.totalQuestions}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'ratings' && (
            <motion.div
              key="ratings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {(!profileData?.ratedQuestions || profileData.ratedQuestions.length === 0) ? (
                <div className="py-12 text-center space-y-2">
                  <Star className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {isAr ? 'لم تقم بتقييم أي سؤال بعد.' : 'You haven\'t rated any questions yet.'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {isAr ? 'خلال مراجعة نتائج أي اختبار، يمكنك الإعجاب بالأسئلة المفيدة لدعم المزاوجة التعليمية التفاعلية.' : 'During review of any quiz, click like or dislike to rate questions.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {profileData.ratedQuestions.map((rating) => {
                    const isLike = rating.ratingValue === 'like';
                    return (
                      <div
                        key={rating.id}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-700/60 space-y-2 text-right hover:shadow-2xs transition-shadow"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 leading-relaxed flex-1">
                            {rating.questionText}
                          </p>
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            isLike 
                              ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200/50' 
                              : 'bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-400 border border-red-200/30'
                          }`}>
                            {isLike ? (
                              <>
                                <ThumbsUp className="w-3 h-3 fill-current" />
                                <span>{isAr ? 'أعجبني' : 'Liked'}</span>
                              </>
                            ) : (
                              <>
                                <ThumbsDown className="w-3 h-3 fill-current" />
                                <span>{isAr ? 'لم يعجبني' : 'Disliked'}</span>
                              </>
                            )}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-slate-100/50 dark:border-slate-800">
                          <span className="truncate max-w-xs block">
                            {isAr ? 'من اختبار:' : 'From Quiz:'} <strong>{rating.quizTitle}</strong>
                          </span>
                          <span className="font-mono flex-shrink-0">
                            {new Date(rating.createdAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'numeric' })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </div>
  );
}
