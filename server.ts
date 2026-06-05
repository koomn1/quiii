/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const DB_PATH = path.join(process.cwd(), 'data', 'db_storage.json');

// Initialize database with premium samples on startup if it doesn't exist
function ensureDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initialData = {
      quizzes: [
        {
          id: 'web-basics-demo',
          title: 'أساسيات تطوير واجهات الويب (HTML & CSS)',
          description: 'اختبار ممتع وتفاعلي لاختبار معلوماتك الأساسية في هيكلة وتصميم صفحات الإنترنت للمبتدئين.',
          creatorId: 'system-demo',
          creatorName: 'المكتبة التقنية العامة',
          questions: [
            {
              id: 'q1',
              type: 'mcq',
              text: 'ماذا يرمز الاختصار HTML؟',
              options: [
                'Hyper Text Markup Language',
                'Home Tool Markup Language',
                'Hyperlinks and Text Markup Language',
                'High Tech Modern Language'
              ],
              correctIndex: 0,
              explanation: 'HTML تعني لغة توصيف النصوص التشعبية وتشكّل العمود الفقري لبناء أي صفحة ويب.'
            },
            {
              id: 'q2',
              type: 'tf',
              text: 'تُستخدم الوسوم <h1> لعرض العنوان الرئيسي الأكبر حجماً في الصفحة.',
              options: ['صح', 'خطأ'],
              correctIndex: 0,
              explanation: 'الوسم h1 يمثل أدق وأهم عنوان في الصفحة (Heading 1) ويكون افتراضياً هو الأكبر حجماً.'
            },
            {
              id: 'q3',
              type: 'mcq',
              text: 'أي من الخصائص التالية تُستخدم لتغيير لون الخلفية في CSS؟',
              options: ['color', 'background-color', 'bgcolor', 'canvas-color'],
              correctIndex: 1,
              explanation: 'تُستخدم الخاصية background-color لتعديل خلفية عناصر HTML بينما color لتلوين النصوص.'
            },
            {
              id: 'q4',
              type: 'tf',
              text: 'ملفات جافاسكريبت الخارجية يتم تضمينها باستخدام الوسم <style>.',
              options: ['صح', 'خطأ'],
              correctIndex: 1,
              explanation: 'يُسخدم الوسم <script> لتضمين ملفات JavaScript الخارجية، بينما <style> مخصص للـ CSS الداخلي.'
            }
          ],
          createdAt: new Date().toISOString(),
          totalPlays: 32,
          avgRating: 4.8,
          ratingsCount: 6
        },
        {
          id: 'ai-trends-demo',
          title: 'الذكاء الاصطناعي التوليدي ومستقبل التقنية',
          description: 'هل تتابع أحدث التطورات؟ اختبر معلوماتك حول نماذج الذكاء الاصطناعي التوليدي وكيفية عملها.',
          creatorId: 'system-demo',
          creatorName: 'قسم الابتكار الرقمي',
          questions: [
            {
              id: 'ai-q1',
              type: 'mcq',
              text: 'ماذا يرمز حرف G في اسم عائلة النماذج الشهيرة GPT؟',
              options: ['Generative (توليدي)', 'General (عام)', 'Global (عالمي)', 'Gradient (تدرجي)'],
              correctIndex: 0,
              explanation: 'يرمز الحرف إلى Generative (Generative Pre-trained Transformer) وهو ما يعبّر عن قدرة النموذج على توليد نصوص جديدة.'
            },
            {
              id: 'ai-q2',
              type: 'tf',
              text: 'نماذج الذكاء الاصطناعي الكبيرة (LLMs) تفهم الكلمات وتحللها بالكامل كبنية نصية واحدة فوراً بدون تحويلها إلى رموز رقمية (Tokens).',
              options: ['صح', 'خطأ'],
              correctIndex: 1,
              explanation: 'تقوم هذه النماذج دائماً بتقطيع النصوص إلى وحدات أصغر تسمى Tokens وتحويلها لأرقام متجهة (Embeddings) لاستيعاب العلاقات الرياضية بينها.'
            },
            {
              id: 'ai-q3',
              type: 'mcq',
              text: 'ما الاسم العلمي لمشكلة تخيل الذكاء الاصطناعي لمعلومات مغلوطة بشكل تبدو فيه صحيحة وثابتة؟',
              options: [
                'الهلوسة (Hallucination)',
                'التلاشي (Vanishing)',
                'التشبع (Saturation)',
                'النسيان الكارثي (Catastrophic Forgetting)'
              ],
              correctIndex: 0,
              explanation: 'الهلوسة أو Hallucination هي الظاهرة التي يكتب فيها النموذج معلومات واثقة وغير حقيقية من نسج ارتباطات عشوائية.'
            }
          ],
          createdAt: new Date().toISOString(),
          totalPlays: 19,
          avgRating: 4.6,
          ratingsCount: 5
        }
      ],
      completions: [
        {
          id: 'comp-1',
          quizId: 'web-basics-demo',
          quizTitle: 'أساسيات تطوير واجهات الويب (HTML & CSS)',
          takerId: 'demo-user-1',
          takerName: 'سلمان الدوسري',
          score: 4,
          totalQuestions: 4,
          rating: 5,
          feedback: 'الموقع منسق وسهل الاستخدام جداً ومحفز لإكمال الاختبارات التقنية!',
          createdAt: new Date().toISOString()
        }
      ]
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2), 'utf8');
  }
}

function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return { quizzes: [], completions: [] };
  }
}

function writeDb(data: any) {
  ensureDb();
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error writing to db_storage:', err);
  }
}

// Lazy load Gemini Client to prevent crashing on boot without API Key
let aiClient: GoogleGenAI | null = null;
function getAi() {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY is not defined in environment secrets.');
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Resilient helper to execute model generation requests with retry & flashfallback mechanisms
async function generateContentWithRetryAndFallback(params: {
  model: string;
  contents: any;
  config?: any;
}) {
  const ai = getAi();
  const maxRetries = 3;
  let delay = 1000; // 1 second initial delay
  let lastError: any = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[Gemini API] Requesting ${params.model} (attempt ${attempt}/${maxRetries})...`);
      const response = await ai.models.generateContent(params);
      return response;
    } catch (error: any) {
      lastError = error;
      const errMsg = error.message || String(error);
      console.warn(`[Gemini API] Target model ${params.model} failed on attempt ${attempt}: ${errMsg}`);

      const isTransient = errMsg.includes('503') ||
                          errMsg.includes('504') ||
                          errMsg.includes('500') ||
                          errMsg.includes('demand') ||
                          errMsg.includes('UNAVAILABLE') ||
                          errMsg.includes('busy') ||
                          error.status === 503 ||
                          error.status === 504 ||
                          error.status === 500;

      if (!isTransient || attempt === maxRetries) {
        break; // Stop retrying if code is not transient OR max retries hit
      }

      console.log(`[Gemini API] Retrying in ${delay}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay *= 2; // exponential backoff
    }
  }

  // If specified model reached failure/rate limit, try fallback models to guarantee output
  const fallbackModels = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
  for (const fallbackModel of fallbackModels) {
    if (fallbackModel === params.model) continue;

    console.log(`[Gemini API] Primary model failed/busy. Attempting fallback: ${fallbackModel}...`);
    try {
      const response = await ai.models.generateContent({
        ...params,
        model: fallbackModel
      });
      console.log(`[Gemini API] Successfully generated fallback content with ${fallbackModel}!`);
      return response;
    } catch (fallbackErr: any) {
      console.error(`[Gemini API] Fallback model ${fallbackModel} also failed: ${fallbackErr.message || fallbackErr}`);
      lastError = fallbackErr;
    }
  }

  throw lastError;
}

// Start Server Setup
async function startServer() {
  const app = express();
  const PORT = 3000;
  app.use(express.json({ limit: '30mb' }));

  // Ensure DB gets initialized
  ensureDb();

  // Root status check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Share origin resolver to circumvent iframe mapping issues
  app.get('/api/share-origin', (req, res) => {
    const protocol = req.get('x-forwarded-proto') || req.protocol || 'https';
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
    const activeHost = host.split(',')[0].trim();
    res.json({ origin: `${protocol}://${activeHost}` });
  });

  // Get all quizzes
  app.get('/api/quizzes', (req, res) => {
    const db = readDb();
    res.json(db.quizzes);
  });

  // Get single quiz
  app.get('/api/quizzes/:id', (req, res) => {
    const db = readDb();
    const quiz = db.quizzes.find((q: any) => q.id === req.params.id);
    if (!quiz) {
      return res.status(404).json({ error: 'لم يتم العثور على هذا الاختبار!' });
    }
    res.json(quiz);
  });

  // Create a new quiz
  app.post('/api/quizzes', (req, res) => {
    const { title, description, creatorId, creatorName, questions } = req.body;
    
    if (!title || !questions || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'بيانات غير مكتملة، يرجى كتابة العنوان والأسئلة.' });
    }

    const db = readDb();
    const newQuiz = {
      id: 'quiz-' + Math.random().toString(36).substr(2, 9),
      title,
      description: description || '',
      creatorId: creatorId || 'anonymous-user',
      creatorName: creatorName || 'صانع غامض',
      questions: questions.map((q: any, index: number) => ({
        id: q.id || `q-${index}-${Date.now()}`,
        type: q.type || 'mcq',
        text: q.text,
        options: q.options || [],
        correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
        explanation: q.explanation || ''
      })),
      createdAt: new Date().toISOString(),
      totalPlays: 0,
      avgRating: 0,
      ratingsCount: 0
    };

    db.quizzes.push(newQuiz);
    writeDb(db);

    res.json({ success: true, quizId: newQuiz.id, quiz: newQuiz });
  });

  // Delete a quiz
  app.delete('/api/quizzes/:id', (req, res) => {
    const quizId = req.params.id;
    const db = readDb();
    const quizIndex = db.quizzes.findIndex((q: any) => q.id === quizId);
    if (quizIndex === -1) {
      return res.status(404).json({ error: 'لم يتم العثور على هذا الاختبار في قاعدة البيانات المحلية.' });
    }
    db.quizzes.splice(quizIndex, 1);
    writeDb(db);
    res.json({ success: true, message: 'تم حذف الاختبار بنجاح من قاعدة البيانات المحلية.' });
  });

  // Update a quiz
  app.put('/api/quizzes/:id', (req, res) => {
    const quizId = req.params.id;
    const updatedData = req.body;
    const db = readDb();
    const quizIndex = db.quizzes.findIndex((q: any) => q.id === quizId);
    if (quizIndex === -1) {
      return res.status(404).json({ error: 'لم يتم العثور على الاختبار.' });
    }
    db.quizzes[quizIndex] = {
      ...db.quizzes[quizIndex],
      ...updatedData,
      id: quizId // lock ID
    };
    writeDb(db);
    res.json({ success: true, quiz: db.quizzes[quizIndex] });
  });

  // Submit test and records score & ratings
  app.post('/api/quizzes/:id/submit', (req, res) => {
    const { takerId, takerName, score, rating, feedback } = req.body;
    const quizId = req.params.id;

    if (!takerName) {
      return res.status(400).json({ error: 'اسم المتسابق مطلوب لحفظ النتائج.' });
    }

    const db = readDb();
    const quizIndex = db.quizzes.findIndex((q: any) => q.id === quizId);
    if (quizIndex === -1) {
      return res.status(404).json({ error: 'الامتحان غير متوفر للتعديل.' });
    }

    const quiz = db.quizzes[quizIndex];
    quiz.totalPlays = (quiz.totalPlays || 0) + 1;

    // Optional quiz star-rating logic
    if (typeof rating === 'number' && rating >= 1 && rating <= 5) {
      const oldCount = quiz.ratingsCount || 0;
      const oldAvg = quiz.avgRating || 0;
      const newCount = oldCount + 1;
      const newAvg = parseFloat(((oldAvg * oldCount + rating) / newCount).toFixed(1));
      
      quiz.ratingsCount = newCount;
      quiz.avgRating = newAvg;
    }

    const newCompletion = {
      id: 'comp-' + Math.random().toString(36).substr(2, 9),
      quizId,
      quizTitle: quiz.title,
      takerId: takerId || 'anonymous-taker',
      takerName,
      score: typeof score === 'number' ? score : 0,
      totalQuestions: quiz.questions.length,
      rating: rating || undefined,
      feedback: feedback || '',
      createdAt: new Date().toISOString()
    };

    db.completions.push(newCompletion);
    writeDb(db);

    res.json({ success: true, completion: newCompletion, updatedQuiz: quiz });
  });

  // Get stats for user profile (returns creations & completions with resolved user name)
  app.get('/api/profiles/:userId', (req, res) => {
    const userId = req.params.userId;
    const db = readDb();

    const createdQuizzes = db.quizzes.filter((q: any) => q.creatorId === userId);
    const completions = db.completions.filter((c: any) => c.takerId === userId);

    // Dynamic name discovery
    let resolvedName = '';
    
    if (db.userNames && db.userNames[userId]) {
      resolvedName = db.userNames[userId];
    } else {
      // Look up previous completions or created quizzes
      const lastCompletion = completions[completions.length - 1];
      const lastQuiz = createdQuizzes[createdQuizzes.length - 1];
      if (lastCompletion && lastCompletion.takerName) {
        resolvedName = lastCompletion.takerName;
      } else if (lastQuiz && lastQuiz.creatorName) {
        resolvedName = lastQuiz.creatorName;
      } else {
        resolvedName = 'طالب ممتاز';
      }
    }

    res.json({
      userId,
      name: resolvedName,
      createdQuizzes,
      completions
    });
  });

  // Update/Save user name across completions & quizzes
  app.post('/api/profiles/:userId/name', (req, res) => {
    const userId = req.params.userId;
    const { name } = req.body;
    
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'الاسم مطلوب ولا يمكن تركه فارغاً.' });
    }
    
    const db = readDb();
    if (!db.userNames) {
      db.userNames = {};
    }
    
    db.userNames[userId] = name.trim();
    
    // Propagate name change to past creations
    db.quizzes = db.quizzes.map((q: any) => {
      if (q.creatorId === userId) {
        q.creatorName = name.trim();
      }
      return q;
    });
    
    // Propagate name change to past completions
    db.completions = db.completions.map((c: any) => {
      if (c.takerId === userId) {
        c.takerName = name.trim();
      }
      return c;
    });
    
    writeDb(db);
    res.json({ success: true, name: name.trim() });
  });

  // OCR Endpoint using server-side Gemini 3.5-flash
  app.post('/api/ocr', async (req, res) => {
    try {
      const { image, mimeType } = req.body;
      if (!image) {
        return res.status(400).json({ error: 'يرجى إرفاق صورة مع الطلب.' });
      }

      // Stripping data prefixes if they exist
      const cleanedBase64 = image.includes('base64,') 
        ? image.split('base64,')[1] 
        : image;

      const cleanedMimeType = mimeType || 'image/jpeg';

      const promptString = `اقرأ هذه الصورة بالكامل واستخرج كافة الأسئلة والتمارين المتوفرة فيها.
القواعد الفنية والتعليمية باختصار:
1. ادعم الأنواع: 'mcq' (خيارات متعددة)، 'tf' (صح/خطأ)، 'essay' (سؤال مقالي).
2. للأسئلة المقالية 'essay': اجعل options فارغة []، و correctIndex بقيمة 0، والجواب النموذجي التفصيلي في correctAnswer.
3. انسخ الأسئلة والخيارات والحلول حرفياً بالكامل كما هي مكتوبة في الصورة دون أي تصحيح أو تعديل وبنفس لغتها الأصلية.`;

      const response = await generateContentWithRetryAndFallback({
        model: 'gemini-3.5-flash',
        contents: [
          {
            inlineData: {
              mimeType: cleanedMimeType,
              data: cleanedBase64
            }
          },
          {
            text: promptString
          }
        ],
        config: {
          systemInstruction: 'أنت ناسخ ومستخرج أسئلة من الصور بتنسيق JSON. انسخ الأسئلة والخيارات حرفياً دون تعديل وبنفس لغتها. يدعم تفصيلاً خيارات mcq وصح/خطأ tf والمقالي essay (حدد correctAnswer واجعل options=[]). لا تُدرج أي نصوص خارج كتلة الـ JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'عنوان الاختبار بلغة الصورة' },
              description: { type: Type.STRING, description: 'وصف موجز بلغة الصورة' },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING, description: 'نص السؤال بلغة الصورة كالمكتوب تماماً' },
                    type: { type: Type.STRING, description: "نوع السؤال: mcq أو tf أو essay" },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "خيارات السؤال. لـ tf تكون ['صح', 'خطأ']، لـ essay اتركها [] فارغة."
                    },
                    correctIndex: { type: Type.INTEGER, description: 'مؤشر الإجابة السليمة تبدأ من 0.' },
                    correctAnswer: { type: Type.STRING, description: 'الحل النموذجي لـ essay فقط.' },
                    explanation: { type: Type.STRING, description: 'تفسير علمي لسبب صحة الإجابة بلغة الصورة' }
                  },
                  required: ['text', 'type', 'options', 'correctIndex']
                }
              }
            },
            required: ['title', 'description', 'questions']
          }
        }
      });

      const extractedText = response.text;
      if (!extractedText) {
        throw new Error('لم يقم نموذج الذكاء الاصطناعي بإرجاع نتيجة صالحة.');
      }

      const extractedJson = JSON.parse(extractedText.trim());
      res.json(extractedJson);

    } catch (e: any) {
      console.error('OCR Extraction Error:', e);
      res.status(500).json({ 
        error: 'عذراً، فشل استخراج الأسئلة من الصورة بالذكاء الاصطناعي.', 
        details: e.message 
      });
    }
  });

  // Direct generation of AI quiz about any topic instantly on topic request!
  app.post('/api/generate-ai-quiz', async (req, res) => {
    try {
      const { topic, amount } = req.body;
      const targetTopic = topic || 'العلوم العامة';
      const targetCount = typeof amount === 'number' ? amount : 5;

      const promptString = `أنشئ اختباراً من ${targetCount} أسئلة متنوعة (mcq، tf، essay) حول موضوع: "${targetTopic}".
صغ الأسئلة والأجوبة والتفسير والوصف بنفس لغة عنوان الموضوع تماماً دون ترجمة.
للأسئلة المقالية (essay): اجعل options[] فارغة، correctIndex = 0، والحل في correctAnswer.`;

      const response = await generateContentWithRetryAndFallback({
        model: 'gemini-3.5-flash',
        contents: promptString,
        config: {
          systemInstruction: 'أنت خبير محتوى أكاديمي. أنشئ مخرجات JSON بالكامل بنفس لغة اسم الموضوع المدخل دون ترجمة. يدعم mcq وtf وessay (حدد correctAnswer واجعل options=[]).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'عنوان الاختبار بلغة الموضوع' },
              description: { type: Type.STRING, description: 'وصف موجز بلغة الموضوع' },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING, description: 'السؤال بلغة الموضوع' },
                    type: { type: Type.STRING, description: "نوع السؤال: mcq أو tf أو essay" },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "الخيارات. لـ tf تكون خيارين مثل ['صح', 'خطأ']. لـ essay اتركها [] فارغة."
                    },
                    correctIndex: { type: Type.INTEGER, description: 'مؤشر الرقم الصحيح يبدأ من 0.' },
                    correctAnswer: { type: Type.STRING, description: 'الحل لـ essay فقط.' },
                    explanation: { type: Type.STRING, description: 'تفسير منطقي فصيح بلغة الموضوع' }
                  },
                  required: ['text', 'type', 'options', 'correctIndex']
                }
              }
            },
            required: ['title', 'description', 'questions']
          }
        }
      });

      const extractedText = response.text;
      if (!extractedText) {
        throw new Error('فشلت عملية إنشاء الاختبار التلقائي.');
      }

      const extractedJson = JSON.parse(extractedText.trim());
      res.json(extractedJson);

    } catch (e: any) {
      console.error('AI quiz generation error:', e);
      res.status(500).json({ 
        error: 'عذراً، فشل إنشاء الأسئلة بالذكاء الاصطناعي.', 
        details: e.message 
      });
    }
  });

  // Generate Quiz from PDF raw text
  app.post('/api/generate-from-pdf-text', async (req, res) => {
    try {
      const { text, amount } = req.body;
      if (!text || !text.trim()) {
        return res.status(400).json({ error: 'يرجى إرسال النص المستخرج من ملف الـ PDF.' });
      }

      const targetCount = typeof amount === 'number' ? amount : 5;
      const isAutoCount = typeof amount !== 'number' || amount <= 0;

      const promptString = `اقرأ النص أدناه واستخلص منه أسئلة تعليمية مناسبة.
${isAutoCount 
  ? `استخرج واكتب كافة الأسئلة المتاحة في المادة لضمان الشمولية الكاملة.`
  : `صغ وولّد ${targetCount} أسئلة دقيقة وشاملة للمادة العلمية من النص.`
}
القواعد باختصار:
1. ادعم الأنواع: 'mcq' (خيارات متعددة)، 'tf' (صح/خطأ)، 'essay' (سؤال مقالي).
2. للأسئلة المقالية 'essay': اجعل options فارغة []، و correctIndex بقيمة 0، والجواب النموذجي التفصيلي في correctAnswer.
3. انسخ الأسئلة والخيارات والحلول حرفياً بالكامل كما هي مكتوبة في النص إن وجدت دون أي تصحيح أو تعديل وبنفس لغتها الأصلية.

النص:
"""
${text}
"""`;

      const response = await generateContentWithRetryAndFallback({
        model: 'gemini-3.5-flash',
        contents: promptString,
        config: {
          systemInstruction: 'أنت ناسخ ومستخرج أسئلة أكاديمية. انسخ الأسئلة وخياراتها حرفياً من النص إن وجدت دون أي تعديل في الصياغة. اكتب مخرجات JSON بنفس لغة النص بالكامل دون ترجمة. يدعم mcq وtf وessay (حدد correctAnswer واجعل options=[]). لا تدرج أي نصوص خارج كتلة JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'عنوان الاختبار بلغة النص الأصلي' },
              description: { type: Type.STRING, description: 'وصف موجز للمحتوى بلغة النص الأصلي' },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    text: { type: Type.STRING, description: 'السؤال بلغة النص الأصلي' },
                    type: { type: Type.STRING, description: "نوع السؤال: mcq أو tf أو essay" },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "خيارات السؤال. لـ tf تكون خيارين مثل ['صح', 'خطأ']. لـ essay اتركها [] فارغة."
                    },
                    correctIndex: { type: Type.INTEGER, description: 'مؤشر الإجابة السليمة تبدأ من 0.' },
                    correctAnswer: { type: Type.STRING, description: 'الحل لـ essay فقط.' },
                    explanation: { type: Type.STRING, description: 'تفسير منطقي فصيح بلغة النص الأصلي' }
                  },
                  required: ['text', 'type', 'options', 'correctIndex']
                }
              }
            },
            required: ['title', 'description', 'questions']
          }
        }
      });

      const extractedText = response.text;
      if (!extractedText) {
        throw new Error('فشلت عملية استخراج الأسئلة من النص للـ PDF.');
      }

      const extractedJson = JSON.parse(extractedText.trim());
      res.json(extractedJson);

    } catch (e: any) {
      console.error('PDF Text Quiz generation error:', e);
      res.status(500).json({ 
        error: 'عذراً، فشل صياغة واختصار المستند لأسئلة بالذكاء الاصطناعي.', 
        details: e.message 
      });
    }
  });

  // Vite integration middleware & production asset server
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running beautifully on http://0.0.0.0:${PORT}`);
  });
}

startServer();
