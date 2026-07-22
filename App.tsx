import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { generateSpeech } from './services/geminiService';
import { createWavBlob } from './utils/audioUtils';

// --- CONFIGURATION: EDIT HERE TO CLAIM COPYRIGHT ---
const APP_OWNER = "Đinh Văn Thành"; 
const APP_CONTACT = "0915.213717";
// --------------------------------------------------

// --- UI Atom Components ---

const Label: React.FC<{ children: React.ReactNode; htmlFor?: string }> = ({ children, htmlFor }) => (
  <label htmlFor={htmlFor} className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{children}</label>
);

const Field: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={`mb-4 ${className || ''}`}>{children}</div>
);

const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => (
  <input
    {...props}
    className={
      "w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-sm text-white placeholder-slate-500 shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none " +
      (props.className ?? "")
    }
  />
);

const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = (props) => (
  <select
    {...props}
    className={
      "w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-sm text-white shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none " +
      (props.className ?? "")
    }
  />
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
}

const Button: React.FC<ButtonProps> = ({ loading, variant = 'primary', ...rest }) => {
  const baseClasses = "inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed ";
  
  // 3D Button styles
  const variants = {
    primary: "bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-[0_5px_0_rgb(30,58,138)] hover:from-blue-400 hover:to-blue-500 hover:shadow-[0_5px_0_rgb(30,58,138),0_10px_20px_rgba(37,99,235,0.4)] active:shadow-[0_0px_0_rgb(30,58,138)] active:translate-y-[5px]",
    secondary: "bg-gradient-to-b from-slate-600 to-slate-700 text-white shadow-[0_5px_0_rgb(30,41,59)] hover:from-slate-500 hover:to-slate-600 hover:shadow-[0_5px_0_rgb(30,41,59),0_10px_20px_rgba(71,85,105,0.4)] active:shadow-[0_0px_0_rgb(30,41,59)] active:translate-y-[5px]",
    outline: "border-2 border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white hover:border-slate-500 active:scale-95",
    ghost: "bg-transparent text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95"
  };

  return (
    <button
      {...rest}
      className={baseClasses + variants[variant] + " " + (rest.className ?? "")}
    >
      {loading ? (
        <>
          <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          Đang xử lý...
        </>
      ) : rest.children}
    </button>
  );
};

interface CardProps {
  children: React.ReactNode;
  title?: string;
  desc?: string;
  className?: string;
}

const Card: React.FC<CardProps> = ({ children, title, desc, className }) => (
  <div className={`rounded-2xl border-t border-l border-slate-700/50 border-b-4 border-r-4 border-b-slate-900 border-r-slate-900 bg-gradient-to-br from-slate-800 to-slate-900 p-6 shadow-2xl h-full flex flex-col transform transition-transform hover:-translate-y-1 hover:shadow-[0_15px_30px_rgba(0,0,0,0.5)] ${className || ''}`}>
    {title && (
      <div className="mb-5 border-b border-slate-700/50 pb-3 flex flex-col">
        <h3 className="text-lg font-bold text-slate-100 uppercase tracking-wide flex items-center gap-2">
          <div className="w-2 h-6 bg-blue-500 rounded-sm"></div>
          {title}
        </h3>
        {desc && <p className="text-xs text-slate-400 mt-1 ml-4">{desc}</p>}
      </div>
    )}
    <div className="flex-grow">{children}</div>
  </div>
);

// --- Constants & Types ---

interface Voice {
  id: string;
  apiId: string;
  name: string;
  description: string;
}

const VOICES_BY_LANGUAGE: Record<string, { male: Voice[], female: Voice[] }> = {
  vi: {
    female: [
      // Standard Voices
      { id: 'vi-female-1', apiId: 'Kore', name: 'Mai Linh (Miền Bắc - Tiêu chuẩn)', description: 'Giọng nữ miền Bắc, ấm áp, truyền cảm.' },
      { id: 'vi-female-2', apiId: 'Zephyr', name: 'Thảo Vy (Miền Nam - Tiêu chuẩn)', description: 'Giọng nữ miền Nam, trẻ trung, trong trẻo.' },
      { id: 'vi-female-3', apiId: 'Kore', name: 'Hà Trang (Miền Bắc - Đọc truyện)', description: 'Giọng nữ miền Bắc, thanh lịch, rõ ràng.' },
      { id: 'vi-female-4', apiId: 'Zephyr', name: 'Ngọc Hân (Miền Nam - Tự nhiên)', description: 'Giọng nữ miền Nam, ngọt ngào, thân thiện.' },
      
      // Marketing / Sales / Advertising
      { id: 'vi-female-ads-1', apiId: 'Zephyr', name: 'Ngọc Diệp (Quảng cáo - Sôi động)', description: 'Giọng nữ miền Nam, năng lượng cao, chốt đơn livestream.' },
      { id: 'vi-female-ads-2', apiId: 'Kore', name: 'Lan Hương (Bán hàng - Sang trọng)', description: 'Giọng nữ miền Bắc, thuyết phục, giới thiệu sản phẩm cao cấp.' },
      { id: 'vi-female-ads-3', apiId: 'Zephyr', name: 'Kim Chi (Review - Thân thiện)', description: 'Giọng nữ review sản phẩm, gần gũi, đáng tin cậy.' },

      // MC Wedding / Events
      { id: 'vi-female-mc-1', apiId: 'Zephyr', name: 'Hồng Hạnh (MC Đám cưới - Tình cảm)', description: 'Giọng nữ MC tiệc cưới, ngọt ngào, xúc động.' },
      { id: 'vi-female-mc-2', apiId: 'Kore', name: 'Thanh Mai (MC Sự kiện - Trang trọng)', description: 'Giọng nữ MC hội nghị, chuyên nghiệp, quyền uy.' },

      // 3-6 Tuổi (Mầm non)
      { id: 'vi-female-child-3-6-n', apiId: 'Zephyr', name: 'Bé Bông (Bắc, 3-6 tuổi)', description: 'Giọng bé gái mầm non miền Bắc, ngây thơ, đáng yêu.' },
      { id: 'vi-female-child-3-6-c', apiId: 'Zephyr', name: 'Bé Nụ (Trung, 3-6 tuổi)', description: 'Giọng bé gái mầm non miền Trung, dễ thương.' },
      { id: 'vi-female-child-3-6-s', apiId: 'Zephyr', name: 'Bé Sữa (Nam, 3-6 tuổi)', description: 'Giọng bé gái mầm non miền Nam, trong trẻo.' },

      // 7-10 Tuổi (Tiểu học)
      { id: 'vi-female-child-7-10-n', apiId: 'Zephyr', name: 'Bé Na (Bắc, 7-10 tuổi)', description: 'Giọng bé gái tiểu học miền Bắc, nhí nhảnh, hoạt bát.' },
      { id: 'vi-female-child-7-10-c', apiId: 'Zephyr', name: 'Bé Mây (Trung, 7-10 tuổi)', description: 'Giọng bé gái tiểu học miền Trung, nhẹ nhàng.' },
      { id: 'vi-female-child-7-10-s', apiId: 'Zephyr', name: 'Bé Cherry (Nam, 7-10 tuổi)', description: 'Giọng bé gái tiểu học miền Nam, vui tươi.' },

      // 10-15 Tuổi (THCS)
      { id: 'vi-female-student-10-15-n', apiId: 'Kore', name: 'Phương Linh (Bắc, 10-15 tuổi)', description: 'Giọng nữ sinh THCS miền Bắc, dịu dàng, lứa tuổi teen.' },
      { id: 'vi-female-student-10-15-c', apiId: 'Zephyr', name: 'Hà My (Trung, 10-15 tuổi)', description: 'Giọng nữ sinh THCS miền Trung, tình cảm.' },
      { id: 'vi-female-student-10-15-s', apiId: 'Zephyr', name: 'Bảo Ngọc (Nam, 10-15 tuổi)', description: 'Giọng nữ sinh THCS miền Nam, năng động.' },

      // 15-18 Tuổi (THPT)
      { id: 'vi-female-student-15-18-n', apiId: 'Kore', name: 'Thu Hương (Bắc, 15-18 tuổi)', description: 'Giọng nữ sinh THPT miền Bắc, trưởng thành, nghiêm túc.' },
      { id: 'vi-female-student-15-18-c', apiId: 'Kore', name: 'Mai Lan (Trung, 15-18 tuổi)', description: 'Giọng nữ sinh THPT miền Trung, sâu sắc.' },
      { id: 'vi-female-student-15-18-s', apiId: 'Zephyr', name: 'Thanh Hằng (Nam, 15-18 tuổi)', description: 'Giọng nữ sinh THPT miền Nam, duyên dáng.' },
    ],
    male: [
      // Standard Voices
      { id: 'vi-male-1', apiId: 'Puck', name: 'Minh Quang (Miền Bắc - Tiêu chuẩn)', description: 'Giọng nam miền Bắc, rõ ràng, dứt khoát.' },
      { id: 'vi-male-2', apiId: 'Charon', name: 'Hoàng Dũng (Miền Nam - Tiêu chuẩn)', description: 'Giọng nam miền Nam, trầm ấm, đáng tin cậy.' },
      { id: 'vi-male-3', apiId: 'Fenrir', name: 'Bảo Long (Miền Bắc - Đọc truyện)', description: 'Giọng nam miền Bắc, trung tính, tự nhiên.' },
      { id: 'vi-male-4', apiId: 'Puck', name: 'Gia Huy (Miền Nam - Tự nhiên)', description: 'Giọng nam miền Nam, trẻ trung, năng động.' },

      // Marketing / Sales / Advertising
      { id: 'vi-male-ads-1', apiId: 'Fenrir', name: 'Minh Đạt (Quảng cáo - Mạnh mẽ)', description: 'Giọng nam TVC, hào sảng, vang, phù hợp quảng cáo xe/công nghệ.' },
      { id: 'vi-male-ads-2', apiId: 'Charon', name: 'Tuấn Hùng (Bán hàng - Tin cậy)', description: 'Giọng nam trầm, thuyết phục, phù hợp BĐS/tài chính.' },
      { id: 'vi-male-ads-3', apiId: 'Puck', name: 'Đức Anh (Sale - Sôi nổi)', description: 'Giọng nam sale, nhanh nhẹn, thúc đẩy hành động (call-to-action).' },

      // MC Wedding / Events
      { id: 'vi-male-mc-1', apiId: 'Charon', name: 'Đức Thịnh (MC Đám cưới - Ấm áp)', description: 'Giọng nam MC tiệc cưới, dày, ấm, truyền cảm.' },
      { id: 'vi-male-mc-2', apiId: 'Puck', name: 'Văn Sơn (MC Sự kiện - Hào hứng)', description: 'Giọng nam MC hoạt náo, team building, sôi động.' },
      { id: 'vi-male-mc-3', apiId: 'Fenrir', name: 'Quốc Khánh (MC Hội nghị - Trang trọng)', description: 'Giọng nam MC sự kiện chính luận, lịch lãm, chuẩn mực.' },

      // 3-6 Tuổi (Mầm non)
      { id: 'vi-male-child-3-6-n', apiId: 'Puck', name: 'Bé Bi (Bắc, 3-6 tuổi)', description: 'Giọng bé trai mầm non miền Bắc, ngộ nghĩnh, hồn nhiên.' },
      { id: 'vi-male-child-3-6-c', apiId: 'Puck', name: 'Cu Tí (Trung, 3-6 tuổi)', description: 'Giọng bé trai mầm non miền Trung, hóm hỉnh.' },
      { id: 'vi-male-child-3-6-s', apiId: 'Puck', name: 'Bé Ken (Nam, 3-6 tuổi)', description: 'Giọng bé trai mầm non miền Nam, hiếu động.' },

      // 7-10 Tuổi (Tiểu học)
      { id: 'vi-male-child-7-10-n', apiId: 'Puck', name: 'Bé Bo (Bắc, 7-10 tuổi)', description: 'Giọng bé trai tiểu học miền Bắc, thông minh, nhanh nhẹn.' },
      { id: 'vi-male-child-7-10-c', apiId: 'Puck', name: 'Bé Bin (Trung, 7-10 tuổi)', description: 'Giọng bé trai tiểu học miền Trung, chân thật.' },
      { id: 'vi-male-child-7-10-s', apiId: 'Puck', name: 'Bé Sóc (Nam, 7-10 tuổi)', description: 'Giọng bé trai tiểu học miền Nam, lanh lợi.' },

      // 10-15 Tuổi (THCS)
      { id: 'vi-male-student-10-15-n', apiId: 'Puck', name: 'Minh Quân (Bắc, 10-15 tuổi)', description: 'Giọng nam sinh THCS miền Bắc, sôi nổi, tuổi mới lớn.' },
      { id: 'vi-male-student-10-15-c', apiId: 'Puck', name: 'Tuấn Anh (Trung, 10-15 tuổi)', description: 'Giọng nam sinh THCS miền Trung, mộc mạc.' },
      { id: 'vi-male-student-10-15-s', apiId: 'Puck', name: 'Gia Bảo (Nam, 10-15 tuổi)', description: 'Giọng nam sinh THCS miền Nam, thân thiện.' },

      // 15-18 Tuổi (THPT)
      { id: 'vi-male-student-15-18-n', apiId: 'Fenrir', name: 'Quang Hải (Bắc, 15-18 tuổi)', description: 'Giọng nam sinh THPT miền Bắc, nam tính, chững chạc.' },
      { id: 'vi-male-student-15-18-c', apiId: 'Puck', name: 'Văn Hậu (Trung, 15-18 tuổi)', description: 'Giọng nam sinh THPT miền Trung, điềm đạm.' },
      { id: 'vi-male-student-15-18-s', apiId: 'Fenrir', name: 'Tấn Tài (Nam, 15-18 tuổi)', description: 'Giọng nam sinh THPT miền Nam, trưởng thành.' },
    ]
  },
  // ... other languages truncated for brevity but functionality preserved ...
  en: {
    female: [
      { id: 'en-female-1', apiId: 'Kore', name: 'Kore', description: 'A standard, clear female voice.' },
      { id: 'en-female-2', apiId: 'Zephyr', name: 'Zephyr', description: 'A warm and friendly female voice.' },
    ],
    male: [
      { id: 'en-male-1', apiId: 'Puck', name: 'Puck', description: 'A youthful and energetic male voice.' },
      { id: 'en-male-2', apiId: 'Charon', name: 'Charon', description: 'A deep and authoritative male voice.' },
      { id: 'en-male-3', apiId: 'Fenrir', name: 'Fenrir', description: 'A mature and calm male voice.' },
    ]
  },
  zh: {
    female: [
      { id: 'zh-female-1', apiId: 'Kore', name: '小美 (Xiǎo Měi)', description: '标准女声，清晰甜美。' },
      { id: 'zh-female-2', apiId: 'Zephyr', name: '静怡 (Jìng Yí)', description: '温柔亲切的女声。' },
    ],
    male: [
      { id: 'zh-male-1', apiId: 'Puck', name: '浩然 (Hàorán)', description: '年轻活力的男声。' },
      { id: 'zh-male-2', apiId: 'Charon', name: '文博 (Wénbó)', description: '深沉稳重的男声。' },
    ]
  },
  // Keep existing languages...
};

const BANNED_WORDS = ["example_banned_word", "profanity"];
const TOKEN_PER_CHAR = 1;
const PRICE_PER_1K_TOKENS = 0.000015;

interface Scenario {
  name: string;
  text: string;
  category: 'general' | 'ads' | 'mc' | 'news' | 'story' | 'child' | 'food';
  mode?: 'single' | 'dialogue';
}

const SCENARIOS: Scenario[] = [
  { 
    name: "Kịch bản bán hàng", 
    category: 'ads',
    text: "Chỉ trong 30 giây, bạn sẽ hiểu tại sao sản phẩm này thay đổi cuộc sống của bạn. Hãy tưởng tượng một buổi sáng thức dậy tràn đầy năng lượng, sẵn sàng chinh phục mọi thử thách." 
  },
  { 
    name: "MC Đám cưới", 
    category: 'mc',
    text: "Hân hoan chào đón quý vị quan khách đã đến chung vui trong ngày trọng đại hôm nay. Giây phút thiêng liêng nhất đã điểm, xin mời mọi người cùng hướng mắt về lễ đường để chào đón hai nhân vật chính xinh đẹp nhất đêm nay." 
  },
  { 
    name: "Quảng cáo Sản phẩm", 
    category: 'ads',
    text: "Bạn đang tìm kiếm giải pháp cho làn da của mình? Đừng lo, với công nghệ dưỡng ẩm đột phá mới, làn da bạn sẽ căng mướt chỉ sau 7 ngày sử dụng. Mua ngay hôm nay để nhận ưu đãi 50%!" 
  },
  { 
    name: "Tuyên truyền Măng non", 
    category: 'child',
    text: "Alo alo! Đây là chương trình phát thanh Măng non của Liên đội trường Tiểu học. Tuần này, chúng mình cùng nhau thi đua thực hiện tốt 5 điều Bác Hồ dạy, giữ gìn vệ sinh trường lớp thật sạch đẹp nhé các bạn ơi!" 
  },
  { 
    name: "Phát thanh Đoàn TN", 
    category: 'news',
    text: "Tuổi trẻ xung kích, sáng tạo, tình nguyện vì cộng đồng! Hưởng ứng Tháng Thanh niên, Đoàn trường phát động chiến dịch 'Ngày Chủ nhật xanh', mời tất cả các đoàn viên thanh niên cùng tham gia dọn dẹp vệ sinh khu phố vào 7h sáng mai." 
  },
  { 
    name: "MC Sự kiện trường học", 
    category: 'mc',
    text: "Nhiệt liệt chào mừng quý vị đại biểu, quý thầy cô giáo cùng toàn thể các em học sinh thân yêu đã về dự Lễ khai giảng năm học mới ngày hôm nay. Tiếng trống trường đã điểm, báo hiệu một năm học mới đầy hứa hẹn bắt đầu!" 
  },
  { 
    name: "Review Phim", 
    category: 'story',
    text: "Bộ phim bom tấn mới ra rạp thực sự là một bữa tiệc thị giác mãn nhãn. Kỹ xảo hoành tráng, cốt truyện lôi cuốn đến phút cuối cùng. Nếu bạn là fan của thể loại hành động viễn tưởng, đây chắc chắn là bộ phim không thể bỏ qua." 
  },
  { 
    name: "Kể chuyện đêm khuya", 
    category: 'story',
    text: "Đêm đã về khuya, phố phường đã chìm vào giấc ngủ. Hãy gác lại những bộn bề lo toan của cuộc sống, thả lỏng tâm trí và cùng lắng nghe những giai điệu êm đềm của cảm xúc..." 
  },
  {
    name: "Thông báo Siêu thị",
    category: 'ads',
    text: "Kính thưa quý khách, siêu thị chúng tôi chuẩn bị đóng cửa trong 15 phút nữa. Quý khách vui lòng kiểm tra lại giỏ hàng và di chuyển ra quầy thu ngân để thanh toán. Xin chân thành cảm ơn."
  },
  {
      name: "Review Ẩm thực",
      category: 'food',
      text: "Hôm nay mình sẽ dẫn các bạn đi ăn một quán bún riêu cua đồng nức tiếng trong con ngõ nhỏ này. Nước dùng vàng ươm, gạch cua đóng tảng thơm phức, ăn kèm với rau sống tươi ngon thì đúng là tuyệt phẩm."
  }
];

export default function App() {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('gemini_api_key') || '');
  const [text, setText] = useState("");
  const [language, setLanguage] = useState('vi');
  
  // Settings
  const [mode, setMode] = useState<'single' | 'dialogue'>('single');
  const [voiceId, setVoiceId] = useState<string>(VOICES_BY_LANGUAGE['vi'].female[0].id);
  const [voiceId2, setVoiceId2] = useState<string>(VOICES_BY_LANGUAGE['vi'].male[0].id);
  
  // Dialogue Names
  const [speaker1Name, setSpeaker1Name] = useState("Nam");
  const [speaker2Name, setSpeaker2Name] = useState("Nữ");

  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(0);
  const [isSSML, setIsSSML] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  // Listening Test Options
  const [enablePartName, setEnablePartName] = useState(false);
  const [partNameText, setPartNameText] = useState("Part 1");
  const [readCount, setReadCount] = useState(1);
  const [enableListenAgain, setEnableListenAgain] = useState(true);
  const [enableTingSound, setEnableTingSound] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const charCount = text.length;
  const estTokens = useMemo(() => charCount * TOKEN_PER_CHAR, [charCount]);
  const estCost = useMemo(() => (estTokens / 1000) * PRICE_PER_1K_TOKENS, [estTokens]);

  const violations = useMemo(() => {
    const lowerText = text.toLowerCase();
    return BANNED_WORDS.filter(word => lowerText.includes(word));
  }, [text]);

  const allVoices = useMemo(() => {
    const langData = VOICES_BY_LANGUAGE[language] || VOICES_BY_LANGUAGE['en'];
    return [...langData.female, ...langData.male];
  }, [language]);

  const selectedVoice1 = useMemo(() => allVoices.find(v => v.id === voiceId), [allVoices, voiceId]);
  const selectedVoice2 = useMemo(() => allVoices.find(v => v.id === voiceId2), [allVoices, voiceId2]);

  // Handle language switch
  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newLang = e.target.value;
    setLanguage(newLang);
    // Reset to defaults for new lang
    const newLangVoices = VOICES_BY_LANGUAGE[newLang] || VOICES_BY_LANGUAGE['en'];
    setVoiceId(newLangVoices.female[0]?.id || newLangVoices.male[0]?.id);
    setVoiceId2(newLangVoices.male[0]?.id || newLangVoices.female[0]?.id);
  };

  const handleSynthesize = useCallback(async () => {
    if (!text.trim()) {
      setError("Please enter some text to synthesize.");
      return;
    }
    if (violations.length > 0) {
      setError(`Content contains banned words: ${violations.join(", ")}`);
      return;
    }

    setError(null);
    setLoading(true);
    setAudioUrl(null);

    try {
      let processedText = text;
      
      if (!isSSML) {
        let baseBlock = text;
        const speakerToUse = (mode === 'dialogue' && speaker1Name) ? `${speaker1Name}: ` : '';

        let blocks: string[] = [];
        
        // Thêm tiêu đề Part (được đọc bởi nhân vật 1 nếu là hội thoại)
        if (enablePartName && partNameText.trim()) {
           blocks.push(`${speakerToUse}${partNameText}.`);
        }
        
        // Lặp lại số lần đọc
        for (let i = 0; i < readCount; i++) {
           blocks.push(baseBlock);
           // Thêm "Listen again!" giữa các lần đọc
           if (i < readCount - 1 && enableListenAgain) {
              blocks.push(`${speakerToUse}Listen again!`);
           }
        }
        
        processedText = blocks.join('\n\n');
      }

      const base64Audio = await generateSpeech({
        text: processedText,
        voiceId: selectedVoice1!.apiId,
        voiceId2: mode === 'dialogue' ? selectedVoice2!.apiId : undefined,
        speaker1Name: mode === 'dialogue' ? speaker1Name : undefined,
        speaker2Name: mode === 'dialogue' ? speaker2Name : undefined,
        speed: mode === 'dialogue' || isSSML ? 1.0 : speed,
        pitch: mode === 'dialogue' || isSSML ? 0 : pitch,
        isSSML,
        mode,
        apiKey: apiKey
      });
      const wavBlob = createWavBlob(base64Audio, enableTingSound);
      const url = URL.createObjectURL(wavBlob);
      setAudioUrl(url);

      setTimeout(() => {
        audioRef.current?.play().catch(console.error);
      }, 100);

    } catch (e: any) {
      console.error(e);
      setError(e.message || "An error occurred while generating speech.");
    } finally {
      setLoading(false);
    }
  }, [text, selectedVoice1, selectedVoice2, speed, pitch, isSSML, violations, mode, speaker1Name, speaker2Name, enablePartName, partNameText, readCount, enableListenAgain, enableTingSound]);
  
  const handleDownload = useCallback(() => {
    if (!audioUrl) return;
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = `tts_${mode}_${new Date().toISOString()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [audioUrl, mode]);

  const insertDialogueTemplate = () => {
    const tpl = `Nam: Xin chào, bạn khỏe không?\nNữ: Mình khỏe, cảm ơn bạn! Còn bạn thế nào?\nNam: Mình cũng rất tốt, thời tiết hôm nay đẹp nhỉ.`;
    setText(tpl);
    setSpeaker1Name("Nam");
    setSpeaker2Name("Nữ");
    const { female, male } = VOICES_BY_LANGUAGE[language] || VOICES_BY_LANGUAGE['en'];
    if (female.length > 0 && male.length > 0) {
      setVoiceId(male[0].id);
      setVoiceId2(female[0].id);
    }
  };

  const handleAutoDetect = useCallback(() => {
    if (!text) {
      alert("Vui lòng nhập đoạn hội thoại trước.");
      return;
    }
    const lines = text.split('\n');
    const detectedSpeakers = new Set<string>();
    for (const line of lines) {
        // Tìm định dạng "Tên: Nội dung" hoặc "Tên - Nội dung"
        const match = line.match(/^([^:\-\n]{1,30}?)\s*[:\-]\s*(.+)/);
        if (match && match[1] && match[2].trim().length > 0) {
            const name = match[1].trim();
            if (name.length > 0) {
                detectedSpeakers.add(name);
            }
        }
    }
    const speakersArray = Array.from(detectedSpeakers);
    if (speakersArray.length >= 1) {
       setSpeaker1Name(speakersArray[0]);
       const { female, male } = VOICES_BY_LANGUAGE[language] || VOICES_BY_LANGUAGE['en'];
       
       if (speakersArray.length >= 2) {
         setSpeaker2Name(speakersArray[1]);
         // Phân bổ 1 giọng nam, 1 giọng nữ để dễ phân biệt
         if (female.length > 0 && male.length > 0) {
             const name1 = speakersArray[0].toLowerCase();
             const name2 = speakersArray[1].toLowerCase();
             const isSpeaker1Female = name1.match(/(nữ|cô|mẹ|chị|bà|gái|mai|lan|hoa|trang|linh|ngọc|vy)/);
             const isSpeaker2Female = name2.match(/(nữ|cô|mẹ|chị|bà|gái|mai|lan|hoa|trang|linh|ngọc|vy)/);
             const isSpeaker1Male = name1.match(/(nam|chú|ba|bố|anh|ông|trai|hùng|dũng|minh|quang|long|huy)/);
             const isSpeaker2Male = name2.match(/(nam|chú|ba|bố|anh|ông|trai|hùng|dũng|minh|quang|long|huy)/);
             
             if (isSpeaker1Female || isSpeaker2Male) {
                 setVoiceId(female[0].id);
                 setVoiceId2(male[0].id);
             } else if (isSpeaker1Male || isSpeaker2Female) {
                 setVoiceId(male[0].id);
                 setVoiceId2(female[0].id);
             } else {
                 // Mặc định: người 1 giọng Nam, người 2 giọng Nữ
                 setVoiceId(male[0].id);
                 setVoiceId2(female[0].id);
             }
         }
       } else {
         if (male.length > 0) setVoiceId(male[0].id);
       }
    } else {
       alert("Không tìm thấy nhân vật nào. Vui lòng nhập theo định dạng 'Tên nhân vật: Nội dung thoại' (VD: Nam: Xin chào)");
    }
  }, [text, language]);

  const handleShare = useCallback(async () => {
    const shareData = {
      title: 'Chuyển văn bản thành giọng nói',
      text: 'Công cụ chuyển đổi văn bản thành giọng nói miễn phí, chất lượng cao với nhiều giọng đọc vùng miền.',
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        alert('Đã sao chép liên kết ứng dụng vào bộ nhớ tạm!'); 
      }
    } catch (err) {
      console.error('Error sharing:', err);
    }
  }, []);

  const { male: maleVoices, female: femaleVoices } = VOICES_BY_LANGUAGE[language] || VOICES_BY_LANGUAGE['en'];

  // Helper to render voice options
  const renderVoiceOptions = () => (
    <>
      {femaleVoices.length > 0 && (
        <optgroup label="Giọng nữ">
          {femaleVoices.map((voice) => (
            <option key={voice.id} value={voice.id}>{voice.name}</option>
          ))}
        </optgroup>
      )}
      {maleVoices.length > 0 && (
        <optgroup label="Giọng nam">
          {maleVoices.map((voice) => (
            <option key={voice.id} value={voice.id}>{voice.name}</option>
          ))}
        </optgroup>
      )}
    </>
  );

  const findBestVoice = (gender: 'male' | 'female', category: string) => {
    const list = gender === 'male' ? maleVoices : femaleVoices;
    const keywords: Record<string, string[]> = {
      ads: ['quảng cáo', 'bán hàng', 'sale', 'sôi động', 'ads'],
      mc: ['mc', 'sự kiện', 'đám cưới', 'trang trọng', 'mc'],
      news: ['tin tức', 'thời sự', 'đọc truyện', 'chính luận'],
      story: ['đọc truyện', 'kể chuyện', 'tình cảm', 'story'],
      child: ['bé', 'mầm non', 'tiểu học', 'child'],
      food: ['review', 'thân thiện', 'food']
    };
    
    const catKeys = keywords[category] || [];
    
    // Find voice where id, name or description contains any keyword
    const best = list.find(v => {
       const searchStr = (v.id + v.name + v.description).toLowerCase();
       return catKeys.some(k => searchStr.includes(k));
    });

    return best || list[0];
  };

  const applyScenario = (s: Scenario, gender: 'male' | 'female' | 'dialogue') => {
    setText(s.text);
    setMode(gender === 'dialogue' ? 'dialogue' : 'single');
    
    if (gender !== 'dialogue') {
      const bestVoice = findBestVoice(gender, s.category);
      if (bestVoice) {
        setVoiceId(bestVoice.id);
      }
    }
  };

  return (
    <div className="flex flex-col min-h-screen font-sans bg-slate-950">
      <div className="flex-grow mx-auto max-w-7xl w-full space-y-6 p-6 pb-20 relative">
        
        {/* Share Button Absolute Position */}
        <div className="absolute top-2 right-2 sm:top-6 sm:right-6 z-10">
           <button 
             onClick={handleShare}
             className="flex items-center gap-2 rounded-full bg-slate-800/80 px-4 py-2 text-xs font-bold text-slate-300 backdrop-blur-md transition-all hover:bg-blue-600 hover:text-white border border-slate-700/50 shadow-lg hover:shadow-blue-500/30"
           >
             <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
             Chia sẻ App
           </button>
        </div>

        <header className="text-center py-6">
          <h1 className="text-3xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-teal-400 via-blue-500 to-purple-500 drop-shadow-sm sm:text-4xl mb-2 animate-pulse">
            CHUYỂN VĂN BẢN THÀNH GIỌNG NÓI
          </h1>
          <p className="text-sm font-medium text-slate-400">Liên hệ: {APP_OWNER} {APP_CONTACT}</p>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* SETTINGS CARD */}
          <Card title="Cấu hình (Settings)" desc="Choose language, voices, and mode" className="lg:col-span-1">
            <Field>
              <Label htmlFor="api-key">Gemini API Key <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-blue-400 font-normal underline hover:text-blue-300 normal-case ml-1">(Lấy Key tại đây)</a></Label>
              <Input 
                id="api-key" 
                type="password" 
                placeholder="Nhập API Key của bạn..." 
                value={apiKey} 
                onChange={(e) => {
                  setApiKey(e.target.value);
                  localStorage.setItem('gemini_api_key', e.target.value);
                }} 
              />
            </Field>

            <Field>
              <Label htmlFor="lang-select">Ngôn ngữ (Language)</Label>
              <Select id="lang-select" value={language} onChange={handleLanguageChange}>
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
                <option value="zh">中文 (Chinese)</option>
                {/* Add other languages as needed */}
              </Select>
            </Field>
            
            <Field>
              <Label>Chế độ (Mode)</Label>
              <div className="flex rounded-lg bg-slate-800 p-1">
                <button
                  onClick={() => setMode('single')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-all ${mode === 'single' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Đơn ca (Single)
                </button>
                <button
                  onClick={() => setMode('dialogue')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-all ${mode === 'dialogue' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  Hội thoại (Dialogue)
                </button>
              </div>
            </Field>

            {mode === 'single' ? (
              // Single Mode Voice Selection
              <>
                <Field>
                  <Label htmlFor="voice-select">Giọng đọc (Voice)</Label>
                  <Select id="voice-select" value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
                    {renderVoiceOptions()}
                  </Select>
                  {selectedVoice1 && <p className="mt-2 text-xs text-slate-400 italic">{selectedVoice1.description}</p>}
                </Field>
                <Field>
                  <Label htmlFor="speed-range">Tốc độ (Speed): {speed.toFixed(2)}x</Label>
                  <input id="speed-range" type="range" min={0.5} max={2} step={0.01} value={speed} onChange={e => setSpeed(parseFloat(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500" disabled={isSSML}/>
                </Field>
                <Field>
                  <Label htmlFor="pitch-range">Cao độ (Pitch): {pitch} semitones</Label>
                  <input id="pitch-range" type="range" min={-12} max={12} step={1} value={pitch} onChange={e => setPitch(parseInt(e.target.value))} className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500" disabled={isSSML}/>
                </Field>
                <div className="flex items-center gap-2 mt-4 pt-2 border-t border-slate-800">
                  <input id="ssml-checkbox" type="checkbox" checked={isSSML} onChange={e => setIsSSML(e.target.checked)} className="h-4 w-4 rounded border-slate-600 bg-slate-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-slate-900"/>
                  <label htmlFor="ssml-checkbox" className="text-sm font-medium text-slate-300">Enable SSML</label>
                </div>
              </>
            ) : (
              // Dialogue Mode Voice Selection
              <div className="space-y-4">
                <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                  <div className="flex justify-between items-center mb-2">
                    <Label>Nhân vật 1</Label>
                    <input 
                        type="text" 
                        value={speaker1Name} 
                        onChange={(e) => setSpeaker1Name(e.target.value)}
                        className="w-16 h-6 px-1 text-xs bg-slate-900 border border-slate-700 rounded text-center focus:ring-1 focus:ring-blue-500 outline-none"
                        placeholder="Name"
                    />
                  </div>
                  <Select value={voiceId} onChange={(e) => setVoiceId(e.target.value)} className="text-xs">
                      {renderVoiceOptions()}
                  </Select>
                  {selectedVoice1 && <p className="mt-1.5 text-[10px] text-slate-400 line-clamp-1">{selectedVoice1.description}</p>}
                </div>

                <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                  <div className="flex justify-between items-center mb-2">
                    <Label>Nhân vật 2</Label>
                    <input 
                        type="text" 
                        value={speaker2Name} 
                        onChange={(e) => setSpeaker2Name(e.target.value)}
                        className="w-16 h-6 px-1 text-xs bg-slate-900 border border-slate-700 rounded text-center focus:ring-1 focus:ring-blue-500 outline-none"
                        placeholder="Name"
                    />
                  </div>
                  <Select value={voiceId2} onChange={(e) => setVoiceId2(e.target.value)} className="text-xs">
                      {renderVoiceOptions()}
                  </Select>
                  {selectedVoice2 && <p className="mt-1.5 text-[10px] text-slate-400 line-clamp-1">{selectedVoice2.description}</p>}
                </div>
                <p className="text-[10px] text-slate-500 text-center">Note: Speed/Pitch adjustments disabled in Dialogue mode.</p>
                <button
                  onClick={handleAutoDetect}
                  className="w-full mt-2 py-2 flex items-center justify-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-xs font-semibold rounded-lg border border-blue-500/30 transition-all active:scale-[0.98]"
                  title="Tự động tìm nhân vật trong văn bản và gán giọng Nam/Nữ"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><path d="M12 5v14"></path><path d="m8 9 4-4 4 4"></path></svg>
                  Tự động nhận diện nhân vật
                </button>
              </div>
            )}
          </Card>

          {/* INPUT CARD */}
          <Card title="Nội dung (Content)" desc={mode === 'dialogue' ? `Format: "${speaker1Name}: Hello" or "${speaker2Name}: Hi"` : "Enter plain text or SSML"} className="lg:col-span-2">
            <div className="relative h-full flex flex-col">
              <textarea
                className="flex-grow w-full resize-none rounded-lg border border-slate-700 bg-slate-800 p-4 text-sm text-slate-200 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono leading-relaxed min-h-[300px]"
                placeholder={
                  mode === 'dialogue' 
                  ? `VD Bài hội thoại 2 nhân vật (App tự động nhận diện theo Tên: Nội dung)\n\nLan: Xin chào!\nNam: Chào bạn.\n...`
                  : (isSSML ? '<speak>Hello <emphasis>world</emphasis>!</speak>' : "Nhập văn bản cần đọc tại đây...")
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              
              {/* Helper for Dialogue */}
              {mode === 'dialogue' && !text && (
                <button 
                  onClick={insertDialogueTemplate}
                  className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-slate-700/80 hover:bg-slate-600 text-white px-4 py-2 rounded-full text-xs backdrop-blur-sm transition shadow-lg border border-slate-500"
                >
                  Chèn kịch bản mẫu
                </button>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between text-xs text-slate-500 font-medium gap-2">
                <div className="flex items-center gap-4">
                  <span>{charCount.toLocaleString()} chars</span>
                  <span>~${estCost.toFixed(6)} est.</span>
                </div>
              </div>
              {violations.length > 0 && (
                <div className="mt-3 rounded bg-red-900/20 p-2 text-xs text-red-400 border border-red-900/50">
                  Warning: Banned words detected - {violations.join(", ")}
                </div>
              )}
              
              {/* Listening Test Options */}
              <div className="mt-4 p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                <div className="text-[11px] font-semibold text-slate-400 mb-2 uppercase tracking-wider flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
                  Tùy chọn bài nghe (Listening Test)
                </div>
                <div className="flex flex-col sm:flex-row gap-5 mt-3 items-start sm:items-center flex-wrap">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="cb-part" checked={enablePartName} onChange={e => setEnablePartName(e.target.checked)} disabled={isSSML} className="h-4 w-4 rounded border-slate-600 bg-slate-700 text-blue-600 focus:ring-blue-500 disabled:opacity-50 cursor-pointer" />
                    <label htmlFor="cb-part" className={`text-xs font-medium cursor-pointer ${isSSML ? 'text-slate-600' : 'text-slate-200'}`}>Đọc tiêu đề</label>
                    {enablePartName && !isSSML && (
                      <input type="text" value={partNameText} onChange={e => setPartNameText(e.target.value)} className="w-20 px-2 py-1 text-xs bg-slate-900 border border-slate-600 rounded focus:ring-1 focus:ring-blue-500 outline-none text-white shadow-inner" placeholder="Part 1" />
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <label htmlFor="read-count" className={`text-xs font-medium ${isSSML ? 'text-slate-600' : 'text-slate-200'}`}>Số lần đọc:</label>
                    <input 
                      type="number" 
                      id="read-count"
                      min="1" 
                      max="10" 
                      value={readCount} 
                      onChange={e => setReadCount(parseInt(e.target.value) || 1)} 
                      disabled={isSSML}
                      className="w-14 px-2 py-1 text-xs bg-slate-900 border border-slate-600 rounded focus:ring-1 focus:ring-blue-500 outline-none text-white shadow-inner disabled:opacity-50"
                    />
                  </div>

                  {readCount > 1 && (
                    <div className="flex items-center gap-2 bg-blue-900/20 px-2 py-1 rounded border border-blue-900/50">
                      <input type="checkbox" id="cb-listen-again" checked={enableListenAgain} onChange={e => setEnableListenAgain(e.target.checked)} disabled={isSSML} className="h-4 w-4 rounded border-slate-600 bg-slate-700 text-blue-600 focus:ring-blue-500 disabled:opacity-50 cursor-pointer" />
                      <label htmlFor="cb-listen-again" className={`text-xs font-medium cursor-pointer ${isSSML ? 'text-slate-600' : 'text-blue-300'}`}>Đọc "Listen again!"</label>
                    </div>
                  )}
                  
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="cb-ting" checked={enableTingSound} onChange={e => setEnableTingSound(e.target.checked)} className="h-4 w-4 rounded border-slate-600 bg-slate-700 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                    <label htmlFor="cb-ting" className="text-xs font-medium text-slate-200 cursor-pointer">Âm "Ting" kết thúc</label>
                  </div>
                </div>
              </div>

              {/* Action Bar */}
              <div className="mt-4 flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-800 items-start sm:items-center justify-between">
                <div className="flex gap-3 w-full sm:w-auto">
                  <Button onClick={handleSynthesize} disabled={loading || !text.trim()} loading={loading} className="w-full sm:w-auto">
                    {mode === 'dialogue' ? 'Tạo hội thoại' : 'Đọc văn bản'}
                  </Button>
                  <Button variant="secondary" onClick={handleDownload} disabled={!audioUrl} className="w-full sm:w-auto">
                    Tải về (WAV)
                  </Button>
                </div>
                
                {audioUrl && (
                  <audio ref={audioRef} src={audioUrl} controls className="h-10 w-full sm:w-64 rounded-lg bg-slate-100" />
                )}
              </div>
              {error && <p className="mt-3 text-sm text-red-500 bg-red-950/30 p-2 rounded border border-red-900/50">{error}</p>}
            </div>
          </Card>
        </div>

        <Card title="Kịch bản mẫu (Quick Scenarios)" desc="Chọn một kịch bản để thử nghiệm nhanh các giọng đọc" className="bg-slate-900/80">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {SCENARIOS.map((p, idx) => (
              <div
                key={idx}
                className="group relative flex flex-col rounded-xl border border-slate-700 bg-slate-800 p-5 transition-all transform hover:-translate-y-2 hover:shadow-[0_10px_20px_rgba(0,0,0,0.4)] hover:border-blue-500 shadow-md"
              >
                <div className="flex-grow cursor-pointer" onClick={() => setText(p.text)}>
                  <div className="font-semibold text-slate-200 mb-2 group-hover:text-blue-400 transition-colors">{p.name}</div>
                  <div className="text-xs text-slate-500 line-clamp-3 mb-4 italic">"{p.text}"</div>
                </div>
                <div className="flex gap-2 mt-auto pt-3 border-t border-slate-700/50">
                   <button 
                      onClick={(e) => { e.stopPropagation(); applyScenario(p, 'male'); }}
                      className="flex-1 rounded bg-slate-700/50 px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-blue-600 hover:text-white transition"
                    >
                      ♂ Nam
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); applyScenario(p, 'female'); }}
                      className="flex-1 rounded bg-slate-700/50 px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-pink-600 hover:text-white transition"
                    >
                      ♀ Nữ
                    </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
      
      {/* Footer Marquee */}
      <footer className="w-full bg-slate-900 border-t border-slate-800 py-2 overflow-hidden sticky bottom-0 z-50">
        <div className="whitespace-nowrap animate-marquee">
          {Array(5).fill(0).map((_, i) => (
            <span key={i} className="text-yellow-400 text-sm font-semibold tracking-wide inline-block px-4">
               bản quyền thuộc về {APP_OWNER} - Zalo {APP_CONTACT}
            </span>
          ))}
        </div>
      </footer>
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
        .animate-marquee {
          animation: marquee 25s linear infinite;
        }
      `}</style>
    </div>
  );
}