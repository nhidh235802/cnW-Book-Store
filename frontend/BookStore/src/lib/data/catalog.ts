// Mock catalogue used until the backend API is wired up (see lib/api).
import atomicHabits from "@/assets/images/books/atomic-habits.jpg";
import thePsychologyOfMoney from "@/assets/images/books/the-psychology-of-money.jpg";
import cleanCode from "@/assets/images/books/clean-code.jpg";
import thePragmaticProgrammer from "@/assets/images/books/the-pragmatic-programmer.jpg";
import deepWork from "@/assets/images/books/deep-work.jpg";
import theAnarchyOfMemory from "@/assets/images/books/the-anarchy-of-memory.jpg";
import silenceAndSolitude from "@/assets/images/books/silence-and-solitude.jpg";
import forgottenCartography from "@/assets/images/books/forgotten-cartography.jpg";
import theGeometryOfThought from "@/assets/images/books/the-geometry-of-thought.jpg";
import theTactileMindImage from "@/assets/images/blog/the-tactile-mind.jpg";
import lostLetterpressPrintersImage from "@/assets/images/blog/lost-letterpress-printers.jpg";
import hundredYearLibraryImage from "@/assets/images/blog/hundred-year-library.jpg";
import type { StaticImageData } from "next/image";
import type { Author, Book, Category, Review } from "@/types/book";
import type { BlogPost } from "@/types/blog";

export const categories: Category[] = [
  {
    id: "c1",
    slug: "fiction",
    name: "Fiction",
    description:
      "Contemporary masterpieces, speculative prose, and rare reprints of continental narratives.",
    icon: "fiction",
  },
  {
    id: "c2",
    slug: "business",
    name: "Business",
    description:
      "Strategic frameworks, macro-economic philosophy, and resilient organizational design.",
    icon: "business",
  },
  {
    id: "c3",
    slug: "technology",
    name: "Technology",
    description:
      "System architecture, seminal computer science treatises, and ethical cybernetics.",
    icon: "technology",
  },
  {
    id: "c4",
    slug: "psychology",
    name: "Psychology",
    description:
      "Cognitive dynamics, behavioral anomalies, and foundational texts of the human condition.",
    icon: "psychology",
  },
  {
    id: "c5",
    slug: "self-development",
    name: "Self Development",
    description:
      "Daily practices, stoic discipline, attentional control, and the architecture of habit.",
    icon: "self-development",
  },
  {
    id: "c6",
    slug: "romance",
    name: "Romance",
    description:
      "Poignant epistolary fiction, classical devotions, and nuanced tales of interpersonal resonance.",
    icon: "romance",
  },
];

export const authors: Author[] = [
  { id: "james-clear", name: "James Clear", nationality: "American", born: "1986", bio: "Writer and speaker focused on habits, decision making, and continuous improvement. His work distils behavioural science into practical systems for everyday life." },
  { id: "morgan-housel", name: "Morgan Housel", nationality: "American", born: "1984", bio: "Partner at The Collaborative Fund and former columnist, known for essays on the strange ways people think about money, risk, and happiness." },
  { id: "robert-c-martin", name: "Robert C. Martin", nationality: "American", born: "1952", bio: "Software engineer and instructor, widely known as “Uncle Bob”, whose writing on craftsmanship shaped a generation of programmers." },
  { id: "thomas-hunt", name: "D. Thomas & A. Hunt", nationality: "British / American", born: "1956 / 1964", bio: "Co-authors of the Agile Manifesto and founders of the Pragmatic Bookshelf, writing about the practice of thoughtful software development." },
  { id: "cal-newport", name: "Cal Newport", nationality: "American", born: "1982", bio: "Professor of computer science at Georgetown University who writes about focus, technology, and the nature of meaningful work." },
  { id: "elena-rostova", name: "Elena Rostova", nationality: "Russian", born: "1979", bio: "Novelist whose layered narratives explore memory, exile, and the fragile archives of private life." },
  { id: "julian-vance", name: "Julian Vance", nationality: "Irish", born: "1968", bio: "Essayist and former monastic scholar writing on attention, quiet, and the contemplative traditions." },
  { id: "harriet-sterling", name: "Harriet Sterling", nationality: "English", born: "1971", bio: "Historian of maps and voyages whose fiction draws on centuries of lost surveys and imagined coastlines." },
  { id: "arthur-pendleton", name: "Arthur Pendleton", nationality: "Scottish", born: "1960", bio: "Cognitive scientist and designer exploring how form, proportion, and pattern structure the way we reason." },
  { id: "daniel-kahneman", name: "Daniel Kahneman", nationality: "Israeli-American", born: "1934", bio: "Nobel laureate psychologist whose research on judgment and decision-making founded behavioural economics." },
  { id: "jane-austen", name: "Jane Austen", nationality: "English", born: "1775", bio: "Novelist of wit and social observation whose six major novels remain among the most beloved in the English language." },
  { id: "marcus-aurelius", name: "Marcus Aurelius", nationality: "Roman", born: "121 AD", bio: "Roman emperor and Stoic philosopher whose private notebooks became one of the most enduring works of practical philosophy." },
  { id: "peter-thiel", name: "Peter Thiel", nationality: "American", born: "1967", bio: "Entrepreneur and investor who writes on innovation, monopoly, and the building of companies that create new things." },
  { id: "don-norman", name: "Don Norman", nationality: "American", born: "1935", bio: "Cognitive scientist and usability pioneer who coined the term “user experience” and championed human-centred design." },
  { id: "rainer-maria-rilke", name: "Rainer Maria Rilke", nationality: "Austrian", born: "1875", bio: "Poet and novelist, one of the most lyrically intense writers of the German language, celebrated for his letters and elegies." },
  { id: "gabriel-garcia-marquez", name: "Gabriel García Márquez", nationality: "Colombian", born: "1927", bio: "Nobel laureate novelist and master of magical realism, chronicler of Macondo and of Latin American history." },
];

type BookSeed = Omit<Book, "authorName" | "language" | "description"> & {
  description?: string;
};

const DEFAULT_DESCRIPTION =
  "A carefully bound edition printed on acid-free paper, chosen by our curators for the clarity of its ideas and the lasting quality of its prose. Each copy is inspected by hand and shipped in archival packaging.";

const seeds: BookSeed[] = [
  { id: "b1", slug: "atomic-habits", title: "Atomic Habits", authorId: "james-clear", categorySlug: "self-development", price: 24, rating: 4.9, reviewCount: 1284, isBestseller: true, format: "Hardcover", pages: 320, publisher: "Avery", publishedYear: 2018, isbn: "978-0735211292", stock: 42, cover: { bg: "#f2ece0", fg: "#3a2a1a", accent: "#c0703a" }, description: "A proven framework for improving every day. Tiny changes, remarkable results: learn how small habits compound into extraordinary outcomes, and how to design an environment that makes good behaviour inevitable." },
  { id: "b2", slug: "the-psychology-of-money", title: "The Psychology of Money", authorId: "morgan-housel", categorySlug: "business", price: 22.5, originalPrice: 26, rating: 4.8, reviewCount: 932, isBestseller: true, format: "Paperback", pages: 256, publisher: "Harriman House", publishedYear: 2020, isbn: "978-0857197689", stock: 30, cover: { bg: "#ebe4d4", fg: "#2b2620", accent: "#8a6b3a" }, description: "Timeless lessons on wealth, greed, and happiness. Doing well with money isn’t necessarily about what you know — it’s about how you behave." },
  { id: "b3", slug: "clean-code", title: "Clean Code", authorId: "robert-c-martin", categorySlug: "technology", price: 38, rating: 4.7, reviewCount: 715, isBestseller: true, format: "Paperback", pages: 464, publisher: "Prentice Hall", publishedYear: 2008, isbn: "978-0132350884", stock: 18, cover: { bg: "#1d1d1b", fg: "#f4f0e6", accent: "#d9b35c" }, description: "A handbook of agile software craftsmanship. Learn to tell the difference between good and bad code, and how to write code that reads like well-written prose." },
  { id: "b4", slug: "the-pragmatic-programmer", title: "The Pragmatic Programmer", authorId: "thomas-hunt", categorySlug: "technology", price: 42, rating: 4.9, reviewCount: 604, isBestseller: true, format: "Hardcover", pages: 352, publisher: "Addison-Wesley", publishedYear: 2019, isbn: "978-0135957059", stock: 12, cover: { bg: "#d8c3a0", fg: "#3b2a17", accent: "#6e4b25" }, description: "Your journey to mastery, revised for its 20th anniversary. Practical advice on careers, architecture, and the responsibility of writing software." },
  { id: "b5", slug: "deep-work", title: "Deep Work", authorId: "cal-newport", categorySlug: "self-development", price: 21, rating: 4.8, reviewCount: 811, isBestseller: true, format: "Paperback", pages: 304, publisher: "Grand Central", publishedYear: 2016, isbn: "978-1455586691", stock: 25, cover: { bg: "#e9d9b8", fg: "#8a2a1f", accent: "#8a2a1f" }, description: "Rules for focused success in a distracted world. The ability to concentrate without distraction is becoming rare — and increasingly valuable." },
  { id: "b6", slug: "the-anarchy-of-memory", title: "The Anarchy of Memory", authorId: "elena-rostova", categorySlug: "fiction", price: 32, rating: 5.0, reviewCount: 48, badge: "First Edition", isNewArrival: true, format: "Clothbound", pages: 412, publisher: "Meridian Press", publishedYear: 2024, isbn: "978-1914240012", stock: 9, cover: { bg: "#efe7d8", fg: "#5a3b2e", accent: "#c2873f" } },
  { id: "b7", slug: "silence-and-solitude", title: "Silence & Solitude", authorId: "julian-vance", categorySlug: "psychology", price: 28, rating: 4.9, reviewCount: 61, badge: "Import", isNewArrival: true, format: "Hardcover", pages: 228, publisher: "Quiet Hours", publishedYear: 2024, isbn: "978-1803510774", stock: 14, cover: { bg: "#d9d6cf", fg: "#33322f", accent: "#7a776f" } },
  { id: "b8", slug: "forgotten-cartography", title: "Forgotten Cartography", authorId: "harriet-sterling", categorySlug: "fiction", price: 45, rating: 4.8, reviewCount: 37, badge: "Hardcover", isNewArrival: true, format: "Hardcover", pages: 488, publisher: "Atlas & Quill", publishedYear: 2024, isbn: "978-1529384113", stock: 6, cover: { bg: "#7a5a32", fg: "#f1e2bf", accent: "#e2c27a" } },
  { id: "b9", slug: "the-geometry-of-thought", title: "The Geometry of Thought", authorId: "arthur-pendleton", categorySlug: "psychology", price: 36, rating: 4.9, reviewCount: 52, badge: "Signed", isNewArrival: true, format: "Hardcover", pages: 296, publisher: "Form & Reason", publishedYear: 2024, isbn: "978-0241689921", stock: 4, cover: { bg: "#ece6d8", fg: "#1c1c1a", accent: "#c79a4a" } },
  { id: "b10", slug: "thinking-fast-and-slow", title: "Thinking, Fast and Slow", authorId: "daniel-kahneman", categorySlug: "psychology", price: 26, rating: 4.7, reviewCount: 1530, format: "Paperback", pages: 512, publisher: "Farrar, Straus and Giroux", publishedYear: 2011, isbn: "978-0374533557", stock: 33, cover: { bg: "#f4f1ea", fg: "#1f3b5a", accent: "#b2442f" } },
  { id: "b11", slug: "pride-and-prejudice", title: "Pride and Prejudice", authorId: "jane-austen", categorySlug: "romance", price: 18, rating: 4.8, reviewCount: 2210, format: "Clothbound", pages: 480, publisher: "Penguin Classics", publishedYear: 1813, isbn: "978-0141199078", stock: 40, cover: { bg: "#5b6b4c", fg: "#f2ead6", accent: "#e3cf9a" } },
  { id: "b12", slug: "meditations", title: "Meditations", authorId: "marcus-aurelius", categorySlug: "self-development", price: 16, rating: 4.9, reviewCount: 1890, format: "Clothbound", pages: 304, publisher: "Modern Library", publishedYear: 180, isbn: "978-0812968255", stock: 27, cover: { bg: "#3e2f24", fg: "#ecdcbc", accent: "#c9a467" } },
  { id: "b13", slug: "zero-to-one", title: "Zero to One", authorId: "peter-thiel", categorySlug: "business", price: 25, rating: 4.6, reviewCount: 742, format: "Hardcover", pages: 224, publisher: "Crown Business", publishedYear: 2014, isbn: "978-0804139298", stock: 20, cover: { bg: "#e8eef2", fg: "#123047", accent: "#2f78a8" } },
  { id: "b14", slug: "the-design-of-everyday-things", title: "The Design of Everyday Things", authorId: "don-norman", categorySlug: "technology", price: 30, rating: 4.7, reviewCount: 488, format: "Paperback", pages: 368, publisher: "Basic Books", publishedYear: 2013, isbn: "978-0465050659", stock: 16, cover: { bg: "#d64933", fg: "#fff6ea", accent: "#fff6ea" } },
  { id: "b15", slug: "letters-to-a-young-poet", title: "Letters to a Young Poet", authorId: "rainer-maria-rilke", categorySlug: "romance", price: 14, rating: 4.9, reviewCount: 356, format: "Clothbound", pages: 128, publisher: "Norton", publishedYear: 1929, isbn: "978-0393310399", stock: 22, cover: { bg: "#e7dccb", fg: "#4a2c2a", accent: "#9b4a3c" } },
  { id: "b16", slug: "one-hundred-years-of-solitude", title: "One Hundred Years of Solitude", authorId: "gabriel-garcia-marquez", categorySlug: "fiction", price: 27, rating: 4.8, reviewCount: 1675, format: "Hardcover", pages: 432, publisher: "Harper Perennial", publishedYear: 1967, isbn: "978-0060883287", stock: 19, cover: { bg: "#2f4a3a", fg: "#f0e3c2", accent: "#e0b45a" } },
];

const coverImages: Record<string, StaticImageData> = {
  "atomic-habits": atomicHabits,
  "the-psychology-of-money": thePsychologyOfMoney,
  "clean-code": cleanCode,
  "the-pragmatic-programmer": thePragmaticProgrammer,
  "deep-work": deepWork,
  "the-anarchy-of-memory": theAnarchyOfMemory,
  "silence-and-solitude": silenceAndSolitude,
  "forgotten-cartography": forgottenCartography,
  "the-geometry-of-thought": theGeometryOfThought,
};

const authorNames = new Map(authors.map((author) => [author.id, author.name]));

export const books: Book[] = seeds.map((seed) => ({
  ...seed,
  authorName: authorNames.get(seed.authorId) ?? "Unknown author",
  language: "English",
  description: seed.description ?? DEFAULT_DESCRIPTION,
  coverImage: coverImages[seed.slug],
}));

export const reviews: Review[] = [
  { id: "r1", bookId: "b1", userName: "Linh N.", rating: 5, title: "Changed my mornings", content: "Practical and clear. The two-minute rule alone was worth the price, and the hardcover is beautifully made.", date: "2024-09-12" },
  { id: "r2", bookId: "b1", userName: "Marco D.", rating: 5, title: "A reference I keep returning to", content: "Not a book you read once. I annotate it every year and find something new.", date: "2024-08-03" },
  { id: "r3", bookId: "b1", userName: "Sara K.", rating: 4, title: "Great, if a little repetitive", content: "The core ideas are excellent. Some chapters repeat earlier points, but the framework is solid.", date: "2024-07-21" },
  { id: "r4", bookId: "b3", userName: "Tuan P.", rating: 5, title: "Every engineer should own a copy", content: "Some examples feel dated, but the principles are timeless. Arrived in perfect condition.", date: "2024-10-01" },
  { id: "r5", bookId: "b6", userName: "Helena W.", rating: 5, title: "Haunting and luminous", content: "The first edition binding is gorgeous — cloth, ribbon marker, and deckled edges.", date: "2024-10-10" },
];

export const blogPosts: BlogPost[] = [
  {
    id: "the-tactile-mind",
    image: theTactileMindImage,
    title: "The Tactile Mind: Why Physical Binding Shapes Deep Comprehension",
    excerpt:
      "Neurological studies reaffirm what book lovers have always sensed: the spatial geography of turning physical pages creates cognitive anchors.",
    author: "Marcus H. Holloway",
    date: "2024-10-14",
    readMinutes: 7,
    tone: "linear-gradient(135deg, #6b4a2b 0%, #b0834f 55%, #e6c995 100%)",
    content: [
      "Neurological studies reaffirm what book lovers have always sensed: the spatial geography of turning physical pages creates cognitive anchors that screens struggle to replicate.",
      "When we read on paper, we remember where a passage sat — top left, near the end of a chapter, beside a coffee stain. These cues form a mental map of the text, and that map supports recall long after the book is closed.",
      "Binding matters too. A well-sewn book opens flat and invites slow reading; a glued spine fights the reader. The physical object shapes the posture of attention.",
      "None of this is an argument against digital reading. It is an argument for choosing the medium deliberately, and for treating the books we intend to keep as instruments of thought.",
    ],
  },
  {
    id: "lost-letterpress-printers",
    image: lostLetterpressPrintersImage,
    title: "In Search of the Lost Letterpress Printers of Renaissance Florence",
    excerpt:
      "Tracing the subterranean workshops along the Arno river where early humanist scholars forged the very typefaces that form the backbone of modern print.",
    author: "Elena Rostova",
    date: "2024-09-28",
    readMinutes: 11,
    tone: "linear-gradient(135deg, #2b2621 0%, #5a4a3a 50%, #a38b6b 100%)",
    content: [
      "Along the Arno, beneath palazzi now given over to boutiques, lie the cellars where Florence’s first printers set type by candlelight.",
      "Their names survive mostly in colophons — a line at the end of a book naming the shop and the date of completion. Following those colophons is how we found the street, and then the door.",
      "The typefaces cut in these workshops travelled to Venice, then Paris, then everywhere. Every serif on this page carries a trace of their labour.",
    ],
  },
  {
    id: "hundred-year-library",
    image: hundredYearLibraryImage,
    title: "The Architecture of a Hundred-Year Personal Library",
    excerpt:
      "Principles for curating an enduring household library that prioritizes re-readability, physical paper durability, and diverse human inquiries over trends.",
    author: "Arthur Pendleton",
    date: "2024-09-12",
    readMinutes: 5,
    tone: "linear-gradient(135deg, #3a2414 0%, #7a4b26 50%, #c08a4f 100%)",
    content: [
      "A library meant to last a century is not built by accumulation but by selection. Ask of each book: will someone want to reread this in thirty years?",
      "Favour acid-free paper and sewn bindings. Keep books away from direct sunlight and damp walls. Shelve upright, not too tightly.",
      "Above all, let the collection reflect a range of human questions — history, poetry, science, faith, craft — so that whoever inherits it finds a conversation, not a trend.",
    ],
  },
];
