// Learn content: interactive lessons, quest map tasks, and contextual hints.
// Pure bilingual data + pure helpers (safe to bundle in the UI).

export type Bi = { en: string; fa: string };

export interface LessonSlide {
  title: Bi;
  body: Bi;
  tip?: Bi;
}

export interface Lesson {
  id: string;
  icon: string;
  title: Bi;
  desc: Bi;
  minutes: number;
  templateId?: string;
  slides: LessonSlide[];
}

export type QuestEventId =
  | "create-project"
  | "add-block"
  | "add-file"
  | "edit-blocks"
  | "run-program"
  | "export-project"
  | "finish-tour"
  | "use-template"
  | "add-package"
  | "import-python"
  | "fix-problem"
  | "stop-run"
  | "clear-console"
  | "share-project"
  | "add-comment"
  | "save-version"
  | "design-data"
  | "verify-pack"
  | "rate-pack"
  | "install-pack";

export interface QuestTask {
  id: string;
  event: QuestEventId;
  title: Bi;
  hint: Bi;
  xp: number;
  action?: LearnAction;
}

export type LearnAction =
  | "open-wizard"
  | "open-templates"
  | "open-import"
  | "open-workspace"
  | "open-packages"
  | "open-export"
  | "open-tour"
  | "open-data"
  | "open-marketplace";

export interface Quest {
  id: string;
  icon: string;
  colour: string;
  title: Bi;
  desc: Bi;
  tasks: QuestTask[];
}

export const LESSONS: Lesson[] = [
  {
    id: "first-10-minutes",
    icon: "🚀",
    minutes: 10,
    title: { en: "Your first 10 minutes", fa: "۱۰ دقیقه اول تو" },
    desc: {
      en: "Create a project, snap blocks, watch real Python appear and run it — start to finish.",
      fa: "پروژه بساز، بلوک‌ها را جفت کن، پایتون واقعی را ببین و اجرایش کن — از اول تا آخر.",
    },
    slides: [
      {
        title: { en: "1. Make a project", fa: "۱. یک پروژه بساز" },
        body: {
          en: "From Home, press Start building, pick a name and a starter like Hello World. A project is just a folder of real Python files.",
          fa: "از خانه، دکمه شروع ساختن را بزن، یک اسم و یک شروع‌کننده مثل سلام دنیا انتخاب کن. پروژه فقط یک پوشه از فایل‌های واقعی پایتون است.",
        },
        tip: { en: "You can always rename files and add folders later in the Block tree.", fa: "هر وقت خواستی می‌توانی بعداً در درخت بلوک‌ها نام فایل‌ها را عوض کنی و پوشه اضافه کنی." },
      },
      {
        title: { en: "2. Snap blocks together", fa: "۲. بلوک‌ها را جفت کن" },
        body: {
          en: "Pick a file on the left, then drag blocks from the toolbox — or search for one by name. Blocks snap with typed sockets so wrong shapes can't connect.",
          fa: "از سمت چپ یک فایل انتخاب کن، بعد بلوک‌ها را از جعبه‌ابزار بکش — یا با نام جستجو کن. بلوک‌ها با سوکت‌های نوع‌دار جفت می‌شوند تا شکل اشتباه وصل نشود.",
        },
      },
      {
        title: { en: "3. Watch real Python grow", fa: "۳. پایتون واقعی را ببین" },
        body: {
          en: "The Live Python panel shows the exact code for your blocks as you edit. Hover a line to light up its block, or click a block to highlight its lines.",
          fa: "پنل پایتون زنده دقیقاً کد بلوک‌هایت را هم‌زمان با ویرایش نشان می‌دهد. روی خطی برو تا بلوکش روشن شود، یا روی بلوکی کلیک کن تا خط‌هایش مشخص شوند.",
        },
      },
      {
        title: { en: "4. Run, fix, export", fa: "۴. اجرا، اصلاح، خروجی" },
        body: {
          en: "Press Run to start your program in a safe fresh folder. If something goes wrong, Pip explains it in plain words. When it works, press Export for a real .zip project.",
          fa: "دکمه اجرا را بزن تا برنامه‌ات در یک پوشه امن تازه شروع شود. اگر مشکلی پیش آمد، پیپ با زبان ساده توضیح می‌دهد. وقتی کار کرد، خروجی را بزن تا پروژه واقعی ‎.zip‎ بگیری.",
        },
        tip: { en: "Project checks watch for typos, missing files and circular imports — and can fix many of them in one click.", fa: "بررسی‌های پروژه مراقب غلط املایی، فایل‌های گم‌شده و importهای چرخشی هستند — و می‌توانند خیلی‌ها را با یک کلیک درست کنند." },
      },
    ],
  },
  {
    id: "words-and-numbers",
    icon: "🔤",
    minutes: 6,
    templateId: "greeter",
    title: { en: "Words, numbers and input", fa: "کلمه‌ها، عددها و ورودی" },
    desc: {
      en: "Store values in variables, ask the user questions and fill text with answers.",
      fa: "مقدارها را در متغیر نگه دار، از کاربر سؤال بپرس و متن را با جواب‌ها پر کن.",
    },
    slides: [
      {
        title: { en: "Variables are labelled boxes", fa: "متغیرها جعبه‌های برچسب‌دارند" },
        body: {
          en: "A set-variable block stores a value under a name. Use the same name later to read it back with a variable block.",
          fa: "بلوک «متغیر بساز» یک مقدار را با یک نام ذخیره می‌کند. بعداً با همان نام و بلوک متغیر آن را می‌خوانی.",
        },
      },
      {
        title: { en: "Ask with input", fa: "با input بپرس" },
        body: {
          en: "The pink ask block shows a question and gives back whatever the user types as text.",
          fa: "بلوک صورتی «بپرس» یک سؤال نشان می‌دهد و هر چه کاربر تایپ کند را به‌صورت متن برمی‌گرداند.",
        },
        tip: { en: "Text and numbers are different: use the as-number block before doing math on typed input.", fa: "متن و عدد فرق دارند: قبل از محاسبه روی ورودی تایپی از بلوک «به عدد» استفاده کن." },
      },
      {
        title: { en: "Fill text with values", fa: "متن را با مقدارها پر کن" },
        body: {
          en: "The fill-text block turns text and variables into an f-string like f\"Hello, {name}!\" — clean, real Python.",
          fa: "بلوک «پر کردن متن» متن و متغیرها را به یک f-string مثل ‎f\"Hello, {name}!\"‎ تبدیل می‌کند — پایتون واقعی و تمیز.",
        },
      },
    ],
  },
  {
    id: "choices-and-loops",
    icon: "🔁",
    minutes: 7,
    templateId: "guessing",
    title: { en: "Choices and repeats", fa: "انتخاب‌ها و تکرارها" },
    desc: {
      en: "Teach your program to decide with if/else and repeat work with for and while loops.",
      fa: "به برنامه‌ات یاد بده با اگر/وگرنه تصمیم بگیرد و با حلقه‌های for و while کارها را تکرار کند.",
    },
    slides: [
      {
        title: { en: "if and else", fa: "اگر و وگرنه" },
        body: {
          en: "An if/else block checks a true/false condition. Only one branch runs: the do part when true, or the else part when false.",
          fa: "بلوک اگر/وگرنه یک شرط درست/نادرست را بررسی می‌کند. فقط یک شاخه اجرا می‌شود: بخش انجام بده وقتی درست است، یا بخش وگرنه وقتی نادرست است.",
        },
        tip: { en: "Comparison blocks (like =, <, >) give true or false — snap them into the if condition.", fa: "بلوک‌های مقایسه (مثل =، <، >) درست یا نادرست می‌دهند — آن‌ها را در شرط اگر بگذار." },
      },
      {
        title: { en: "Repeat for each item", fa: "برای هر عضو تکرار کن" },
        body: {
          en: "A for-each loop takes a list and runs its body once per item, putting the current item in the loop variable.",
          fa: "حلقه «برای هر عضو» یک لیست می‌گیرد و بدنه‌اش را برای هر عضو یک بار اجرا می‌کند و عضو فعلی را در متغیر حلقه می‌گذارد.",
        },
      },
      {
        title: { en: "Repeat while true", fa: "تا وقتی درست است تکرار کن" },
        body: {
          en: "A while loop keeps going as long as its condition stays true. Make sure something inside changes so it can stop!",
          fa: "حلقه while تا وقتی شرطش درست بماند ادامه می‌دهد. مطمئن شو چیزی داخلش تغییر می‌کند تا بتواند تمام شود!",
        },
        tip: { en: "If a loop never ends, Pythonia stops it after 10 seconds and explains what happened.", fa: "اگر حلقه‌ای هیچ‌وقت تمام نشود، پایتونیا بعد از ۱۰ ثانیه متوقفش می‌کند و توضیح می‌دهد چه شد." },
      },
    ],
  },
  {
    id: "objects-and-classes",
    icon: "🏗️",
    minutes: 8,
    title: { en: "Classes and objects", fa: "کلاس‌ها و اشیا" },
    desc: {
      en: "Build blueprints with classes, store data on self, and make objects with their own behaviour.",
      fa: "با کلاس الگو بساز، داده را روی self نگه دار و اشیایی با رفتار خودشان بساز.",
    },
    slides: [
      {
        title: { en: "A class is a blueprint", fa: "کلاس یک الگو است" },
        body: {
          en: "A class block groups methods (functions) that belong together. __init__ runs when you create a new object from the class.",
          fa: "بلوک کلاس متدها (تابع‌های) مربوط به هم را دور یکدیگر جمع می‌کند. ‎__init__‎ وقتی اجرا می‌شود که از کلاس شیء جدیدی بسازی.",
        },
      },
      {
        title: { en: "self remembers things", fa: "self چیزها را به خاطر می‌سپارد" },
        body: {
          en: "Use the set-attribute block to store values like self.name = name. Other methods read them with the attribute-of block.",
          fa: "از بلوک «تنظیم ویژگی» استفاده کن تا مقدارهایی مثل ‎self.name = name‎ را ذخیره کنی. متدهای دیگر آن‌ها را با بلوک «ویژگیِ» می‌خوانند.",
        },
      },
      {
        title: { en: "Inheritance and helpers", fa: "ارث‌بری و کمک‌کننده‌ها" },
        body: {
          en: "Put a parent class name in the class header (like Animal) to inherit its methods. @dataclass creates fields for you, and enum gives a fixed set of choices.",
          fa: "نام کلاس والد را در سرصفحه کلاس بنویس (مثل Animal) تا متدهایش را به ارث ببرد. ‎@dataclass‎ فیلدها را خودکار می‌سازد و enum مجموعه ثابتی از گزینه‌ها می‌دهد.",
        },
      },
    ],
  },
  {
    id: "templates-and-packages",
    icon: "🎒",
    minutes: 5,
    templateId: "web-api",
    title: { en: "Templates, packages and importing", fa: "قالب‌ها، بسته‌ها و ورود کد" },
    desc: {
      en: "Start faster with templates, add libraries safely, and bring your own Python files into blocks.",
      fa: "با قالب‌ها سریع‌تر شروع کن، کتابخانه‌ها را امن اضافه کن و فایل‌های پایتون خودت را به بلوک بیاور.",
    },
    slides: [
      {
        title: { en: "Pick a template and take its tour", fa: "یک قالب انتخاب کن و تورش را ببین" },
        body: {
          en: "The Templates gallery has ready projects with guided tours. Peek inside to read the real Python before creating your copy.",
          fa: "نگارخانه قالب‌ها پروژه‌های آماده با تور راهنما دارد. قبل از ساختن نسخه خودت، داخلش را ببین و پایتون واقعی‌اش را بخوان.",
        },
      },
      {
        title: { en: "Add packages the safe way", fa: "بسته‌ها را امن اضافه کن" },
        body: {
          en: "Open Packages from the workspace to add trusted libraries. Each project gets its own safe Python folder and requirements.txt, and secrets stay in .env — never in blocks.",
          fa: "از کارگاه بخش بسته‌ها را باز کن تا کتابخانه‌های مورد اعتماد را اضافه کنی. هر پروژه پوشه پایتون امن و ‎requirements.txt‎ خودش را دارد و اطلاعات حساس در ‎.env‎ می‌مانند — هرگز در بلوک‌ها.",
        },
      },
      {
        title: { en: "Import existing Python", fa: "پایتون موجود را وارد کن" },
        body: {
          en: "From Home, choose Open a project to import .py files or a folder. Supported code becomes blocks; anything fancy is kept word-for-word as Raw Code.",
          fa: "از خانه، «باز کردن پروژه» را بزن تا فایل‌های ‎.py‎ یا یک پوشه را وارد کنی. کد پشتیبانی‌شده بلوک می‌شود و هر چیز پیشرفته مو‌به‌مو به‌صورت کد خام می‌ماند.",
        },
      },
    ],
  },
  {
    id: "real-world-packs",
    icon: "🌍",
    minutes: 9,
    templateId: "pack-web-fastapi",
    title: { en: "Real-world packs", fa: "بسته‌های دنیای واقعی" },
    desc: {
      en: "Build web apps, data reports, bots, games, automations and AI helpers with ready blocks and safe secrets.",
      fa: "برنامه وب، گزارش داده، ربات، بازی، خودکارسازی و کمک‌کننده هوش مصنوعی را با بلوک‌های آماده و کلیدهای امن بساز.",
    },
    slides: [
      {
        title: { en: "Web: FastAPI & Flask", fa: "وب: FastAPI و Flask" },
        body: {
          en: "A web-app block creates FastAPI() or Flask(__name__), and a web-route block answers a URL path with a function. Open Templates → FastAPI Starter Pack to try it.",
          fa: "بلوک برنامه وب شیء ‎FastAPI()‎ یا ‎Flask(__name__)‎ را می‌سازد و بلوک مسیر وب به یک نشانی با یک تابع جواب می‌دهد. در قالب‌ها → بسته شروع FastAPI امتحانش کن.",
        },
      },
      {
        title: { en: "Data: tables & charts", fa: "داده: جدول و نمودار" },
        body: {
          en: "Read a CSV into a pandas table, preview the first rows, then plot two columns with matplotlib — imports are added for you automatically.",
          fa: "یک CSV را داخل جدول pandas بخوان، چند ردیف اول را ببین و بعد دو ستون را با matplotlib نمودار کن — کتابخانه‌ها خودکار import می‌شوند.",
        },
      },
      {
        title: { en: "Bots without leaked tokens", fa: "ربات بدون لو رفتن توکن" },
        body: {
          en: "Telegram and Discord bot blocks only store the secret setting name (like TELEGRAM_BOT_TOKEN). Real tokens live in a local .env file that is never exported — only .env.example is.",
          fa: "بلوک‌های ربات تلگرام و دیسکورد فقط نام تنظیم محرمانه را نگه می‌دارند (مثل ‎TELEGRAM_BOT_TOKEN‎). توکن واقعی در فایل ‎.env‎ محلی است که هرگز خروجی نمی‌شود — فقط ‎.env.example‎.",
        },
      },
      {
        title: { en: "Games & automation", fa: "بازی و خودکارسازی" },
        body: {
          en: "Pygame blocks start a window, draw a red rectangle and flip the frame. Automation blocks read a text file, fetch a trusted URL and write a result file inside a safe with block.",
          fa: "بلوک‌های پای‌گیم پنجره را باز می‌کنند، مستطیل قرمز می‌کشند و فریم را نشان می‌دهند. بلوک‌های خودکارسازی فایل متنی می‌خوانند، نشانی مورد اعتماد را می‌گیرند و فایل نتیجه را داخل بلوک امن with می‌نویسند.",
        },
      },
      {
        title: { en: "AI helpers safely", fa: "کمک‌کننده هوش مصنوعی به‌شکل امن" },
        body: {
          en: "The AI client block reads OPENAI_API_KEY and an optional OPENAI_BASE_URL from .env, and the ask-AI block sends a prompt and returns the text answer. Never paste a key into a block.",
          fa: "بلوک کلاینت هوش مصنوعی ‎OPENAI_API_KEY‎ و در صورت نیاز ‎OPENAI_BASE_URL‎ را از ‎.env‎ می‌خواند و بلوک پرسش، پرامپت را می‌فرستد و جواب متنی را برمی‌گرداند. هرگز کلید را داخل بلوک نگذار.",
        },
        tip: { en: "API calls can cost money and send prompts to a remote service — only use services you trust.", fa: "تماس‌های API ممکن است هزینه داشته باشند و پرامپت را به سرویس بیرونی بفرستند — فقط از سرویس‌های مورد اعتماد استفاده کن." },
      },
    ],
  },
  {
    id: "collaboration",
    icon: "🤝",
    minutes: 6,
    title: { en: "Share, comment & time travel", fa: "اشتراک، نظر و سفر در زمان" },
    desc: {
      en: "Share projects with a link, leave comments on blocks, keep version history with visual diffs, and use classroom mode — all offline.",
      fa: "پروژه را با لینک به اشتراک بگذار، روی بلوک‌ها نظر بگذار، تاریخچه نسخه‌ها با تفاوت‌های دیداری نگه دار و از حالت کلاس استفاده کن — همه آفلاین.",
    },
    slides: [
      {
        title: { en: "Share links carry the project", fa: "لینک اشتراک پروژه را با خود دارد" },
        body: {
          en: "Press Share in the workspace to create a link (starting with share=). Anyone who opens it gets their own copy of the files — no server or account is needed.",
          fa: "در کارگاه دکمه اشتراک را بزن تا یک لینک بسازی (شروع با ‎share=‎). هر کسی بازش کند نسخه خودش از فایل‌ها را می‌گیرد — بدون سرور یا حساب.",
        },
      },
      {
        title: { en: "Comments stay attached to blocks", fa: "نظرها به بلوک‌ها چسبیده می‌مانند" },
        body: {
          en: "Select a block in the editor, open Comments and write a note. Resolved comments can be reopened, and a 💬 badge marks blocks with open notes.",
          fa: "یک بلوک را در ویرایشگر انتخاب کن، بخش نظرها را باز کن و یادداشت بنویس. نظر حل‌شده را می‌شود دوباره باز کرد و نشان 💬 بلوک‌های دارای نظر باز را مشخص می‌کند.",
        },
      },
      {
        title: { en: "Versions & visual diff", fa: "نسخه‌ها و تفاوت دیداری" },
        body: {
          en: "Open History to save a snapshot before big changes. Compare shows green added lines and red removed lines, and Restore brings an old version back safely.",
          fa: "بخش تاریخچه را باز کن تا قبل از تغییرهای بزرگ نسخه ذخیره کنی. مقایسه خط‌های اضافه‌شده را سبز و حذف‌شده را قرمز نشان می‌دهد و بازگردانی نسخه قدیمی را امن برمی‌گرداند.",
        },
        tip: { en: "Teachers can build a classroom kit with instructions and tasks that students open with one link.", fa: "معلم‌ها می‌توانند بسته کلاس با دستور و تمرین بسازند که دانش‌آموزها با یک لینک باز کنند." },
      },
    ],
  },
  {
    id: "scale-and-data",
    icon: "🗄️",
    minutes: 7,
    title: { en: "Big projects & databases", fa: "پروژه‌های بزرگ و پایگاه داده" },
    desc: {
      en: "Search huge projects fast, design tables visually, add seed rows, migrate safely and restore backups.",
      fa: "در پروژه‌های بزرگ سریع جستجو کن، جدول‌ها را بصری طراحی کن، ردیف نمونه اضافه کن، امن مهاجرت کن و پشتیبان را برگردان.",
    },
    slides: [
      {
        title: { en: "Huge projects stay snappy", fa: "پروژه‌های بزرگ روان می‌مانند" },
        body: {
          en: "When a project has many blocks, the block tree only draws the rows on screen and indexes blocks in the background. Type in the tree search box to jump straight to any block.",
          fa: "وقتی پروژه بلوک‌های زیادی دارد، درخت بلوک فقط ردیف‌های روی صفحه را می‌کشد و بلوک‌ها را در پس‌زمینه نمایه می‌کند. در کادر جستجوی درخت تایپ کن تا مستقیم به هر بلوکی برسی.",
        },
      },
      {
        title: { en: "Draw your database", fa: "پایگاه داده‌ات را بکش" },
        body: {
          en: "Open Data in the workspace to add tables and columns with ticks for primary key, not-null, unique and links. Pick SQLite (works instantly) or PostgreSQL, and see real SQL update live.",
          fa: "در کارگاه بخش داده را باز کن تا جدول و ستون اضافه کنی، با تیک‌های کلید اصلی، غیرخالی، یکتا و پیوند. SQLite (فوری کار می‌کند) یا PostgreSQL را انتخاب کن و SQL واقعی را زنده ببین.",
        },
      },
      {
        title: { en: "Migrations, seeds & backups", fa: "مهاجرت، داده نمونه و پشتیبان" },
        body: {
          en: "Press Put database.py in project to add data/database.py. Change a column later to get a migration — destructive changes warn you in red. Add sample rows and save a backup JSON before big changes.",
          fa: "دکمه ساخت ‎database.py‎ در پروژه را بزن تا ‎data/database.py‎ اضافه شود. بعداً ستونی را تغییر بده تا مهاجرت بسازد — تغییرهای خطرناک با رنگ قرمز هشدار می‌دهند. ردیف نمونه اضافه کن و قبل از تغییرهای بزرگ پشتیبان JSON بگیر.",
        },
        tip: { en: "SQLite needs no server and runs with plain Python. PostgreSQL requires the psycopg package to connect.", fa: "SQLite به سرور نیاز ندارد و با پایتون معمولی اجرا می‌شود. PostgreSQL برای اتصال به بسته psycopg نیاز دارد." },
      },
    ],
  },
  {
    id: "marketplace-trust",
    icon: "🛡️",
    minutes: 6,
    title: { en: "Safe packs & marketplace", fa: "بسته‌های امن و بازار" },
    desc: {
      en: "Understand signed packs, permissions, reviews, ratings and update channels before adding anything to your project.",
      fa: "قبل از اضافه کردن چیزی به پروژه‌ات، بسته‌های امضاشده، مجوزها، بررسی‌ها، امتیازها و کانال‌های به‌روزرسانی را بشناس.",
    },
    slides: [
      {
        title: { en: "Signed packs are sealed envelopes", fa: "بسته امضاشده پاکت مهروموم‌شده است" },
        body: {
          en: "Open Marketplace in the workspace. Each official pack carries a digital signature (🔏 Verified). If even one letter changes, the signature stops matching and Pythonia warns you.",
          fa: "در کارگاه بازار را باز کن. هر بسته رسمی یک امضای دیجیتال دارد (🔏 تأییدشده). اگر حتی یک حرف عوض شود، امضا دیگر نمی‌خواند و پایتونیا هشدار می‌دهد.",
        },
        tip: { en: "You can paste a signed pack code to check it before installing. Unsigned or broken packs can't be installed.", fa: "می‌توانی کد یک بسته امضاشده را بچسبانی تا قبل از نصب بررسی شود. بسته‌های بدون امضا یا خراب نصب نمی‌شوند." },
      },
      {
        title: { en: "Permissions are promises you can read", fa: "مجوزها قول‌هایی خواندنی هستند" },
        body: {
          en: "Every pack lists what it needs: internet access, files in the project, reading .env key names, or a desktop window. High-risk permissions need a safety note in plain words.",
          fa: "هر بسته می‌گوید به چه چیزی نیاز دارد: اینترنت، فایل‌های پروژه، خواندن نام کلیدهای ‎.env‎ یا پنجره دسکتاپ. مجوزهای پرخطر به توضیح ایمنی ساده نیاز دارند.",
        },
      },
      {
        title: { en: "Reviews, ratings, channels & offline cache", fa: "بررسی، امتیاز، کانال و حافظه آفلاین" },
        body: {
          en: "The review checklist shows 7 trust checks before install. Rate packs with stars, pick Stable/Beta/Nightly update channels, and keep using the catalog offline thanks to the built-in cache.",
          fa: "فهرست بررسی ۷ آزمون اعتماد را قبل از نصب نشان می‌دهد. با ستاره به بسته‌ها امتیاز بده، کانال به‌روزرسانی پایدار/آزمایشی/شبانه را انتخاب کن و با حافظه داخلی حتی آفلاین از بازار استفاده کن.",
        },
      },
    ],
  },
];

export const QUESTS: Quest[] = [
  {
    id: "first-steps",
    icon: "🐣",
    colour: "var(--fam-data)",
    title: { en: "First Steps", fa: "قدم‌های اول" },
    desc: {
      en: "Create a project, add a block and change something in the workspace.",
      fa: "یک پروژه بساز، بلوک اضافه کن و چیزی را در کارگاه تغییر بده.",
    },
    tasks: [
      {
        id: "q1-create",
        event: "create-project",
        xp: 10,
        title: { en: "Create your first project", fa: "اولین پروژه‌ات را بساز" },
        hint: {
          en: "Press Start building on Home, give it a name and pick any starter.",
          fa: "در خانه دکمه شروع ساختن را بزن، یک اسم بده و هر شروع‌کننده‌ای انتخاب کن.",
        },
        action: "open-wizard",
      },
      {
        id: "q1-file",
        event: "add-file",
        xp: 10,
        title: { en: "Add a file block", fa: "یک بلوک فایل اضافه کن" },
        hint: {
          en: "In the Block tree, press + File, type a valid Python name like helper and confirm.",
          fa: "در درخت بلوک‌ها دکمه + فایل را بزن، یک نام معتبر پایتونی مثل helper بنویس و تأیید کن.",
        },
        action: "open-workspace",
      },
      {
        id: "q1-edit",
        event: "edit-blocks",
        xp: 15,
        title: { en: "Change a block value", fa: "مقدار یک بلوک را عوض کن" },
        hint: {
          en: "Open a file and edit a text or number field in a block — watch Live Python update instantly.",
          fa: "یک فایل را باز کن و یک فیلد متن یا عدد را در بلوک عوض کن — ببین پایتون زنده فوری به‌روز می‌شود.",
        },
        action: "open-workspace",
      },
    ],
  },
  {
    id: "run-and-share",
    icon: "🚀",
    colour: "var(--fam-io)",
    title: { en: "Run & Share", fa: "اجرا و اشتراک" },
    desc: {
      en: "Run a program to completion, export a real project, and finish a guided lesson.",
      fa: "یک برنامه را تا آخر اجرا کن، پروژه واقعی خروجی بگیر و یک درس راهنما را تمام کن.",
    },
    tasks: [
      {
        id: "q2-run",
        event: "run-program",
        xp: 20,
        title: { en: "Run a program successfully", fa: "یک برنامه را با موفقیت اجرا کن" },
        hint: {
          en: "Press Run in the Run console. A finished program shows a green Finished badge and exit code 0.",
          fa: "در کنسول اجرا دکمه اجرا را بزن. برنامه تمام‌شده نشان سبز «تمام شد» و کد خروج ۰ نشان می‌دهد.",
        },
        action: "open-workspace",
      },
      {
        id: "q2-export",
        event: "export-project",
        xp: 20,
        title: { en: "Export your project", fa: "از پروژه‌ات خروجی بگیر" },
        hint: {
          en: "Press Export in the workspace header and download the .zip (or a single .py file).",
          fa: "در سرصفحه کارگاه دکمه خروجی را بزن و فایل ‎.zip‎ (یا یک فایل ‎.py‎) را دانلود کن.",
        },
        action: "open-export",
      },
      {
        id: "q2-tour",
        event: "finish-tour",
        xp: 15,
        title: { en: "Finish the welcome tour", fa: "تور خوش‌آمدگویی را تمام کن" },
        hint: {
          en: "Replay the welcome tour from Settings and press through to the last slide.",
          fa: "تور خوش‌آمدگویی را از تنظیمات دوباره پخش کن و تا آخرین اسلاید جلو برو.",
        },
        action: "open-tour",
      },
    ],
  },
  {
    id: "templates-and-tools",
    icon: "🎒",
    colour: "var(--fam-advanced)",
    title: { en: "Templates & Tools", fa: "قالب‌ها و ابزارها" },
    desc: {
      en: "Create a project from a template, add a trusted package, and import Python from outside.",
      fa: "از یک قالب پروژه بساز، یک بسته مورد اعتماد اضافه کن و پایتون بیرونی را وارد کن.",
    },
    tasks: [
      {
        id: "q3-template",
        event: "use-template",
        xp: 20,
        title: { en: "Use a template", fa: "از یک قالب استفاده کن" },
        hint: {
          en: "Open Templates, peek inside a card, then press Use template.",
          fa: "بخش قالب‌ها را باز کن، داخل یک کارت را ببین، بعد دکمه استفاده از قالب را بزن.",
        },
        action: "open-templates",
      },
      {
        id: "q3-package",
        event: "add-package",
        xp: 20,
        title: { en: "Add a package to a project", fa: "یک بسته به پروژه اضافه کن" },
        hint: {
          en: "In the workspace open Packages and add a trusted package like requests.",
          fa: "در کارگاه بخش بسته‌ها را باز کن و یک بسته مورد اعتماد مثل requests اضافه کن.",
        },
        action: "open-packages",
      },
      {
        id: "q3-import",
        event: "import-python",
        xp: 25,
        title: { en: "Import a Python file", fa: "یک فایل پایتون وارد کن" },
        hint: {
          en: "On Home choose Open a project and pick a .py file or a folder.",
          fa: "در خانه «باز کردن پروژه» را بزن و یک فایل ‎.py‎ یا پوشه انتخاب کن.",
        },
        action: "open-import",
      },
    ],
  },
  {
    id: "bug-squasher",
    icon: "🛠️",
    colour: "var(--fam-flow)",
    title: { en: "Bug Squasher", fa: "شکارچی باگ" },
    desc: {
      en: "Use the safety tools: one-click fixes, stopping a runaway program, and clearing the console.",
      fa: "از ابزارهای ایمنی استفاده کن: اصلاح یک‌کلیکی، توقف برنامه سرکش و پاک کردن کنسول.",
    },
    tasks: [
      {
        id: "q4-fix",
        event: "fix-problem",
        xp: 25,
        title: { en: "Apply a one-click fix", fa: "یک اصلاح یک‌کلیکی را اجرا کن" },
        hint: {
          en: "Make two files import each other, then press the Fix button in Project checks.",
          fa: "دو فایل بساز که همدیگر را import کنند، بعد در بررسی‌های پروژه دکمه درستش کن را بزن.",
        },
        action: "open-workspace",
      },
      {
        id: "q4-stop",
        event: "stop-run",
        xp: 15,
        title: { en: "Stop a running program", fa: "یک برنامه در حال اجرا را متوقف کن" },
        hint: {
          en: "Run a forever loop and press Stop in the Run console.",
          fa: "یک حلقه بی‌پایان اجرا کن و در کنسول اجرا دکمه توقف را بزن.",
        },
        action: "open-workspace",
      },
      {
        id: "q4-clear",
        event: "clear-console",
        xp: 10,
        title: { en: "Clear the console", fa: "کنسول را پاک کن" },
        hint: {
          en: "After a run finishes, press Clear in the Run console to reset it.",
          fa: "بعد از تمام شدن اجرا، در کنسول اجرا دکمه پاک کردن را بزن.",
        },
        action: "open-workspace",
      },
    ],
  },
  {
    id: "real-world-maker",
    icon: "🌍",
    colour: "var(--mint)",
    title: { en: "Real-world Maker", fa: "سازنده دنیای واقعی" },
    desc: {
      en: "Pick a real-world pack — web, data, bots, games, automation or AI — add its package, run its safe demo and export it with .env.example.",
      fa: "یک بسته دنیای واقعی انتخاب کن — وب، داده، ربات، بازی، خودکارسازی یا هوش مصنوعی — بسته‌اش را اضافه کن، نمایش امنش را اجرا کن و با ‎.env.example‎ خروجی بگیر.",
    },
    tasks: [
      {
        id: "q5-template",
        event: "use-template",
        xp: 25,
        title: { en: "Open a real-world pack template", fa: "یک قالب بسته دنیای واقعی را باز کن" },
        hint: {
          en: "Open Templates and use one of the six pack cards: FastAPI, Pandas & Plots, Telegram & Discord, Pygame, Files & HTTP, or AI Client.",
          fa: "بخش قالب‌ها را باز کن و یکی از شش کارت بسته را استفاده کن: FastAPI، pandas و نمودار، تلگرام و دیسکورد، پای‌گیم، فایل و HTTP یا کلاینت هوش مصنوعی.",
        },
        action: "open-templates",
      },
      {
        id: "q5-package",
        event: "add-package",
        xp: 20,
        title: { en: "Add the pack's trusted package", fa: "بسته مورد اعتماد را اضافه کن" },
        hint: {
          en: "Open Packages and add a matching library like fastapi, pandas, pygame, requests or openai. The pack template already lists it for you.",
          fa: "بخش بسته‌ها را باز کن و کتابخانه مرتبط مثل fastapi، pandas، pygame، requests یا openai را اضافه کن. قالب بسته از قبل آن را فهرست کرده است.",
        },
        action: "open-packages",
      },
      {
        id: "q5-run",
        event: "run-program",
        xp: 25,
        title: { en: "Run the pack's safe demo", fa: "نمایش امن بسته را اجرا کن" },
        hint: {
          en: "Every pack has a main.py that runs with the standard library only — press Run to see it work before installing extra libraries.",
          fa: "هر بسته یک main.py دارد که فقط با کتابخانه استاندارد اجرا می‌شود — قبل از نصب کتابخانه‌های اضافه دکمه اجرا را بزن تا کارش را ببینی.",
        },
        action: "open-workspace",
      },
      {
        id: "q5-export",
        event: "export-project",
        xp: 20,
        title: { en: "Export the pack safely", fa: "بسته را امن خروجی بگیر" },
        hint: {
          en: "Press Export and download the .zip. Check that .env.example lists key names only — never real secrets.",
          fa: "دکمه خروجی را بزن و ‎.zip‎ را دانلود کن. ببین ‎.env.example‎ فقط نام کلیدها را دارد — هرگز مقدار محرمانه واقعی را نه.",
        },
        action: "open-export",
      },
    ],
  },
  {
    id: "team-and-classroom",
    icon: "🤝",
    colour: "var(--fam-structure)",
    title: { en: "Team & Classroom", fa: "تیم و کلاس" },
    desc: {
      en: "Share a project with a link, leave a comment on a block and save a version snapshot.",
      fa: "یک پروژه را با لینک به اشتراک بگذار، روی یک بلوک نظر بگذار و از پروژه نسخه ذخیره کن.",
    },
    tasks: [
      {
        id: "q6-share",
        event: "share-project",
        xp: 25,
        title: { en: "Create a share link", fa: "یک لینک اشتراک بساز" },
        hint: {
          en: "In the workspace press Share, add a title and press Create share link — or create a classroom kit.",
          fa: "در کارگاه دکمه اشتراک را بزن، یک عنوان بگذار و دکمه ساختن لینک اشتراک را بزن — یا یک بسته کلاس بساز.",
        },
        action: "open-workspace",
      },
      {
        id: "q6-comment",
        event: "add-comment",
        xp: 20,
        title: { en: "Comment on a block", fa: "روی یک بلوک نظر بگذار" },
        hint: {
          en: "Click a block in the editor, open Comments and add a helpful note.",
          fa: "روی یک بلوک در ویرایشگر کلیک کن، بخش نظرها را باز کن و یک یادداشت مفید بنویس.",
        },
        action: "open-workspace",
      },
      {
        id: "q6-version",
        event: "save-version",
        xp: 20,
        title: { en: "Save a version snapshot", fa: "یک نسخه ذخیره کن" },
        hint: {
          en: "Open History, give the version a label and press Save version.",
          fa: "بخش تاریخچه را باز کن، به نسخه یک برچسب بده و دکمه ذخیره نسخه را بزن.",
        },
        action: "open-workspace",
      },
    ],
  },
  {
    id: "data-designer",
    icon: "🗄️",
    colour: "var(--fam-definitions)",
    title: { en: "Data Designer", fa: "طراح داده" },
    desc: {
      en: "Design a small database with seed rows, see the SQL and migration, and add database.py to your project.",
      fa: "یک پایگاه داده کوچک با ردیف‌های نمونه طراحی کن، SQL و مهاجرت را ببین و ‎database.py‎ را به پروژه‌ات اضافه کن.",
    },
    tasks: [
      {
        id: "q7-open",
        event: "design-data",
        xp: 30,
        title: { en: "Apply a database design to your project", fa: "یک طرح پایگاه داده را به پروژه‌ات اعمال کن" },
        hint: {
          en: "Open Data in the workspace, edit a table or add seed rows, then press Put database.py in project.",
          fa: "در کارگاه بخش داده را باز کن، یک جدول را ویرایش کن یا ردیف نمونه اضافه کن، بعد دکمه ساخت ‎database.py‎ در پروژه را بزن.",
        },
        action: "open-data",
      },
      {
        id: "q7-sql",
        event: "design-data",
        xp: 15,
        title: { en: "Peek at the generated SQL", fa: "نگاهی به SQL تولیدشده بینداز" },
        hint: {
          en: "In Data → SQL switch between Schema SQL, Seed SQL and Migration to see the real SQL.",
          fa: "در بخش داده → SQL بین SQL ساختار، SQL نمونه و مهاجرت جابه‌جا شو تا SQL واقعی را ببینی.",
        },
        action: "open-data",
      },
      {
        id: "q7-backup",
        event: "design-data",
        xp: 15,
        title: { en: "Back up or restore your data design", fa: "از طرح داده‌ات پشتیبان بگیر یا بازگردان" },
        hint: {
          en: "In Data → Backup press Create backup or paste a saved backup JSON and press Restore backup.",
          fa: "در بخش داده → پشتیبان دکمه ساخت پشتیبان را بزن یا JSON پشتیبان ذخیره‌شده را بچسبان و بازگردانی پشتیبان را بزن.",
        },
        action: "open-data",
      },
    ],
  },
  {
    id: "trusted-pack-explorer",
    icon: "🛡️",
    colour: "var(--mint)",
    title: { en: "Trusted Pack Explorer", fa: "کاوشگر بسته امن" },
    desc: {
      en: "Open the marketplace, check a pack's review checklist, verify a signed pack code, rate a pack and install one into your project.",
      fa: "بازار را باز کن، فهرست بررسی یک بسته را ببین، کد یک بسته امضاشده را تأیید کن، به بسته امتیاز بده و یکی را در پروژه‌ات نصب کن.",
    },
    tasks: [
      {
        id: "q8-verify",
        event: "verify-pack",
        xp: 25,
        title: { en: "Check or verify a signed pack", fa: "یک بسته امضاشده را بررسی یا تأیید کن" },
        hint: {
          en: "In the workspace open Marketplace, read the review checklist or paste a signed pack code and press Verify signed pack.",
          fa: "در کارگاه بازار را باز کن، فهرست بررسی را بخوان یا کد بسته امضاشده را بچسبان و دکمه بررسی بسته امضاشده را بزن.",
        },
        action: "open-marketplace",
      },
      {
        id: "q8-rate",
        event: "rate-pack",
        xp: 15,
        title: { en: "Rate a pack with stars", fa: "به یک بسته ستاره بده" },
        hint: {
          en: "Press one of the stars on any pack card. Ratings stay on this device.",
          fa: "روی یکی از ستاره‌های کارت هر بسته بزن. امتیازها روی همین دستگاه می‌مانند.",
        },
        action: "open-marketplace",
      },
      {
        id: "q8-install",
        event: "install-pack",
        xp: 20,
        title: { en: "Install a trusted pack's packages", fa: "بسته‌های نرم‌افزاری یک بسته امن را نصب کن" },
        hint: {
          en: "Press Install on a verified pack. Its trusted add-on packages are added to your project's requirements.",
          fa: "روی بسته تأییدشده دکمه نصب را بزن. بسته‌های افزودنی مورد اعتمادش به نیازمندی‌های پروژه‌ات اضافه می‌شوند.",
        },
        action: "open-marketplace",
      },
    ],
  },
];

export function findLesson(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

export function findQuest(id: string): Quest | undefined {
  return QUESTS.find((q) => q.id === id);
}

export interface ComputedQuest extends Quest {
  completed: boolean;
  doneCount: number;
  totalCount: number;
  percent: number;
  xpEarned: number;
  xpTotal: number;
}

export interface LearningSummary {
  quests: ComputedQuest[];
  totalXp: number;
  maxXp: number;
  earnedXp: number;
  percent: number;
  completedQuests: number;
  completedTasks: number;
  totalTasks: number;
  currentQuestId: string | null;
}

export function computeLearningSummary(completedEvents: Iterable<string>): LearningSummary {
  const events = new Set(completedEvents);
  let earnedXp = 0;
  let maxXp = 0;
  let completedTasks = 0;
  let totalTasks = 0;
  let completedQuests = 0;
  let currentQuestId: string | null = null;
  const quests: ComputedQuest[] = QUESTS.map((q) => {
    let doneCount = 0;
    let xpEarned = 0;
    let xpTotal = 0;
    for (const task of q.tasks) {
      xpTotal += task.xp;
      if (events.has(task.event)) {
        doneCount += 1;
        xpEarned += task.xp;
      }
    }
    const completed = doneCount === q.tasks.length && q.tasks.length > 0;
    if (completed) completedQuests += 1;
    else if (currentQuestId === null) currentQuestId = q.id;
    earnedXp += xpEarned;
    maxXp += xpTotal;
    completedTasks += doneCount;
    totalTasks += q.tasks.length;
    const totalCount = q.tasks.length;
    return {
      ...q,
      completed,
      doneCount,
      totalCount,
      percent: totalCount ? Math.round((doneCount / totalCount) * 100) : 0,
      xpEarned,
      xpTotal,
    };
  });
  return {
    quests,
    totalXp: earnedXp,
    maxXp,
    earnedXp,
    percent: maxXp ? Math.round((earnedXp / maxXp) * 100) : 0,
    completedQuests,
    completedTasks,
    totalTasks,
    currentQuestId,
  };
}

export function learnerLevel(xp: number, lang: "en" | "fa"): { level: number; name: string; nextAt: number } {
  const levels = [
    { at: 0, en: "Curious Beginner", fa: "تازه‌کار کنجکاو" },
    { at: 30, en: "Block Builder", fa: "بلوک‌ساز" },
    { at: 75, en: "Code Explorer", fa: "کاوشگر کد" },
    { at: 130, en: "Python Maker", fa: "پایتون‌ساز" },
    { at: 200, en: "Studio Champion", fa: "قهرمان کارگاه" },
  ];
  let idx = 0;
  for (let i = 0; i < levels.length; i++) if (xp >= levels[i].at) idx = i;
  return {
    level: idx + 1,
    name: levels[idx][lang],
    nextAt: idx + 1 < levels.length ? levels[idx + 1].at : levels[idx].at,
  };
}

// ---------- contextual hints ----------

export interface HintContext {
  fileCount: number;
  diagnosticsErrors: number;
  diagnosticsWarnings: number;
  hasRun: boolean;
  hasExported: boolean;
  hasDeps: boolean;
  selectedKind?: string | null;
}

export function contextualHints(ctx: HintContext, lang: "en" | "fa"): string[] {
  const hints: string[] = [];
  if (ctx.fileCount === 0) {
    hints.push(lang === "fa"
      ? "این پروژه هنوز فایلی ندارد — در درخت بلوک‌ها یک بلوک فایل اضافه کن تا شروع شود."
      : "This project has no files yet — add a File block in the Block tree to get started.");
  }
  if (ctx.diagnosticsErrors > 0) {
    const n = ctx.diagnosticsErrors;
    hints.push(lang === "fa"
      ? `${n} خطا در بررسی‌های پروژه هست — دکمه «درستش کن» را بزن تا پایتونیا یک‌کلیکی درستش کند.`
      : `There ${n === 1 ? "is" : "are"} ${n} error${n === 1 ? "" : "s"} in Project checks — press the Fix button and Pythonia can repair ${n === 1 ? "it" : "them"} in one click.`);
  } else if (ctx.diagnosticsWarnings > 0) {
    hints.push(lang === "fa"
      ? "بررسی‌های پروژه یک هشدار دارد؛ نگاهی به آن بینداز تا کدت تمیزتر شود."
      : "Project checks found a small warning — take a look to keep your project tidy.");
  }
  if (ctx.fileCount > 0 && !ctx.hasRun) {
    hints.push(lang === "fa"
      ? "دکمه اجرا را در کنسول اجرا بزن تا برنامه‌ات را زنده ببینی؛ اگر خطایی بود، با زبان ساده توضیح داده می‌شود."
      : "Press Run in the Run console to see your program come alive — if anything goes wrong, Pip explains it in plain words.");
  }
  if (ctx.selectedKind === "file") {
    hints.push(lang === "fa"
      ? "روی یک خط از پایتون زنده برو تا بلوکش روشن شود؛ روی خط کلیک کن تا به همان بلوک بروی."
      : "Hover a line in Live Python to light up its block — click the line to jump straight to that block.");
  }
  if (ctx.fileCount > 0 && !ctx.hasDeps) {
    hints.push(lang === "fa"
      ? "به افزونه‌ای مثل requests نیاز داری؟ بخش بسته‌ها را باز کن؛ هر پروژه پوشه پایتون امن خودش را دارد."
      : "Need an add-on like requests? Open Packages — each project gets its own safe Python folder.");
  }
  if (ctx.hasRun && !ctx.hasExported) {
    hints.push(lang === "fa"
      ? "وقتی برنامه‌ات درست کار کرد، دکمه خروجی را بزن تا پروژه واقعی ‎.zip‎ را دانلود کنی."
      : "When your program works the way you like, press Export to download the real project as a .zip.");
  }
  if (hints.length === 0) {
    hints.push(lang === "fa"
      ? "عالی پیش می‌روی! یک قالب تازه را در نگارخانه قالب‌ها امتحان کن یا یک فایل پایتون موجود را وارد کن."
      : "You're doing great! Try a fresh template in the gallery, or import an existing Python file from Home.");
  }
  return hints;
}
