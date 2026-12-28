import type { Listing } from "./listings";

type Kind = Listing["type"];
export type Lookup = { type: Kind; keyword: string; offset: number };
export type Reply = {
  text: string;
  prompts?: string[];
  asking?: Kind;
  search?: Lookup;
  topic?: "credit" | "trust" | "matches";
  link?: "/trades" | "/account";
};

export const starters = [
  "Find a teacher",
  "Find learners",
  "How are matches found?",
  "How do credits work?",
  "How is trust calculated?",
];
const help = ["Find a teacher", "Find learners", "Send a proposal"];
const start = (type: Kind): Reply => ({
  text:
    type === "offer"
      ? "What would you like to learn? Type a skill or choose one below. I’ll search public offers."
      : "What can you teach? I’ll look for public requests from people who want to learn it.",
  asking: type,
  prompts: ["React", "Photography", "Python"],
});

type Rule = [RegExp, Reply];
// Answers describe the marketplace rules. They never assume a signed-in identity.
const topics: Rule[] = [
  [
    /\b(reset|password|forgot|recover|verification|verify|resend)\b/i,
    {
      text: "For a reset, choose Forgot password on the sign-in form. For verification, sign in and request another link in Account. Links expire in 30 minutes and work once. Never share a password or link in chat.",
      link: "/account",
    },
  ],
  [
    /\b(sign ?in|log ?in|register|sign ?up|account|profile|github|google)\b/i,
    {
      text: "Open Account to sign in or create an account. Use the same sign-in method as before. Once signed in, you can edit your name, bio, interests and portfolio.",
      link: "/account",
      prompts: ["Create a listing", "Find a teacher"],
    },
  ],
  [
    /\b(earn|gain|more credits?|refund|return my credit|get credits?|cancel.*credit)\b/i,
    {
      text: "Teach a lesson booked with a credit. You earn it when the learner marks the booking complete. A declined, withdrawn or cancelled booking releases the learner’s reserved credit. A direct swap doesn’t move credits.",
      topic: "credit",
      prompts: ["Find learners", "Create a listing"],
    },
  ],
  [
    /\b(credits?|wallet|balance|book|booking|pay|cost)\b/i,
    {
      text: "Each member starts with one credit. It lets you book an offer even when the teacher doesn’t need your skill. Open an offer and choose “Book for 1 credit”. It’s reserved until you complete or cancel. Check your balance on your dashboard.",
      topic: "credit",
      prompts: ["How do I earn credits?", "Find a teacher"],
    },
  ],
  [
    /\b(no matches|no results|not (?:getting|seeing)|can.t find|missing matches|no matching request)\b/i,
    {
      text: "Check that you published both an offer and a request. Use the same tags as other members, such as “react”. A partner might teach what you want without requesting anything you offer. In that case there’s no matching proposal.",
      topic: "matches",
      prompts: ["Create a listing", "How do credits work?"],
    },
  ],
  [
    /\b(ai|recommendations?|suggestions?|recommend|suggested)\b/i,
    {
      text: "AI suggestions use your learning interests and requests to find offers with related words and topics. Trust contributes a smaller part. A suggestion can be useful even without a two-way match.",
      prompts: ["How are matches found?", "Find a teacher"],
    },
  ],
  [
    /\b(match(?:es|ing)?|reciprocal|rank(?:ing)?)\b/i,
    {
      text: "SkillLoop compares offer and request tags in both directions. Mutual matches come first. Skill overlap counts for up to 70%, the other person’s trust up to 20% and proximity up to 10%. For example, you teach React and want photography, and they want React and teach photography.",
      topic: "matches",
      prompts: ["No matches", "Send a proposal", "How is trust calculated?"],
    },
  ],
  [
    /\b(vouch(?:ing|es)?|reviews?|ratings?|feedback)\b/i,
    {
      text: "After a completed exchange, open the past trade. Each participant can vouch for the other once per trade and leave a separate star rating and review. Cancelled trades aren’t eligible.",
      topic: "trust",
      link: "/trades",
      prompts: ["How is trust calculated?"],
    },
  ],
  [
    /\b(trust|scores?|reputation|pagerank)\b/i,
    {
      text: "Trust is a relative score from 0 to 100. Vouches after completed trades form a network. Endorsements from well-connected trusted members carry more weight. New vouches can appear before scores refresh. A zero can simply mean a new or unconnected account.",
      topic: "trust",
      prompts: ["How do I vouch?", "How are matches found?"],
    },
  ],
  [
    /\b(map|near(?:by| me|est)?|location|meetup|distance|radius|address)\b/i,
    {
      text: "Open Map to browse approximate areas. In Listings, choose a location before filtering by radius or sorting by nearest. An exact meetup is only shared between the two participants during an accepted direct swap. Keep addresses out of public descriptions.",
      prompts: ["Find a teacher", "Send a proposal"],
    },
  ],
  [
    /\b(schedule|calendar|confirm a time|session time|reschedule)\b/i,
    {
      text: "In Trades, open an active exchange and choose a future time under Plan a session. Your partner confirms the one-hour slot. Both calendars are checked for conflicts. You can export the event to your calendar.",
      link: "/trades",
      prompts: ["How do I message someone?"],
    },
  ],
  [
    /\b(chat|messages?|files?|attach(?:ments?)?|photos?|notifications?)\b/i,
    {
      text: "Open an accepted exchange under Trades → Active to chat or attach a PNG, JPEG, PDF or text file up to 5 MiB. Past conversations stay readable. I can’t read or send your private messages.",
      link: "/trades",
      prompts: ["Schedule a session", "How do I vouch?"],
    },
  ],
  [
    /\b(cancel|withdraw|decline|accept|complete|finish)\b/i,
    {
      text: "In Trades, senders can withdraw a pending request and recipients can accept or decline it. Either person can cancel an active trade. For a credit booking, only the learner can mark it complete.",
      link: "/trades",
      prompts: ["How do credits work?", "How do I vouch?"],
    },
  ],
  [
    /\b(swap|propos(?:e|als?)|trades?|exchange|barter|send a request)\b/i,
    {
      text: "Publish what you teach and what you want to learn. In Matches, choose Propose trade, check the partner’s request, add a note and send. The recipient can accept in Trades. In Try demo the proposal is only simulated.",
      prompts: [
        "Create a listing",
        "How are matches found?",
        "How do credits work?",
      ],
    },
  ],
  [
    /\b(save[ds]?|favou?rites?|bookmark)\b/i,
    {
      text: "Sign in, open a listing and use the heart to save it. Look under Saved in Listings to return to it. Your saved list is private.",
      prompts: ["Find a teacher"],
    },
  ],
  [
    /\b(listings?|publish|post|create|draft|offer a skill|add a skill|tags?)\b/i,
    {
      text: "Sign in and choose Listings → New listing. Select an offer for something you teach or a request for something you want. Give it a clear title, description, category and up to three tags. Publish it when you’re ready. Drafts stay private.",
      prompts: ["Find learners", "How are matches found?"],
    },
  ],
  [
    /\b(what is skillloop|how (?:does (?:it|skillloop)|to use)|get started|demo)\b/i,
    {
      text: "SkillLoop connects people who want to exchange lessons. Browse Listings or Map as a guest. Choose Try demo on the guest homepage to practice a swap, or sign in to trade for real.",
      prompts: help,
    },
  ],
];

const learn =
  /^(?:(?:please |can you |help me )?(?:find|show|search(?: for)?|look for)(?: me)?(?: (?:someone (?:who (?:can teach|teaches)|to teach)(?: me)?|(?:a |an )?(?:teacher|offers?|classes|lessons) (?:for|in|on)))?|(?:i(?:'d like| want| need| would like| love) to |can i |how (?:do|can) i )?learn|who (?:can )?teach(?:es)?(?: me)?|i(?:'m| am) looking for) (.+)$/i;
const teach =
  /^(?:(?:i (?:can|want to|would like to)|i'd like to) teach|i (?:offer|teach)|teach|who (?:wants to learn|needs)|find (?:learners|students|requests) (?:for|in)) (.+)$/i;

// Only a skill name goes to the existing public search. Other messages stay local.
export function respond(input: string, previous?: Reply): Reply {
  const q = input
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.?!]+$/, "")
    .replace(/’/g, "'");
  if (
    /^(?:hi|hey|hello|help|hey there|help me|who are you|what can you do)$/i.test(
      q,
    )
  )
    return {
      text: "I can help you find a skill, arrange a swap or understand how SkillLoop works. What would you like to do?",
      prompts: help,
    };
  if (/^(?:thanks|thank you|ok|okay|great)\b/i.test(q))
    return {
      text: "You’re welcome. What would you like to explore next?",
      prompts: help,
    };
  if (
    previous?.topic === "matches" &&
    /^(?:why (?:not|none)|why (?:don'?t i|do i not) (?:see|get|have) any|how (?:do|can) i get more)$/i.test(
      q,
    )
  )
    return respond("No matches");
  if (
    /^(?:find (?:a teacher|a skill|skills?|offers?)|(?:i want to )?learn|search|browse)$/i.test(
      q,
    )
  )
    return start("offer");
  if (
    /^(?:find (?:learners|students|requests)|(?:i want to |i can )?teach)$/i.test(
      q,
    )
  )
    return start("want");
  if (
    previous?.topic === "trust" &&
    /^(?:how (?:is it calculated|do i (?:increase|improve) it)|why (?:is it )?zero)$/i.test(
      q,
    )
  )
    return {
      text: "Complete exchanges and invite partners to vouch. The trust job starts from trusted members and follows vouches. Your score can stay at zero until the next refresh or until a path reaches you.",
      prompts: ["How do I vouch?"],
    };
  if (
    previous?.topic === "credit" &&
    /\b(?:them|it|more)\b/i.test(q) &&
    /\b(?:get|use|spend)\b/i.test(q)
  )
    return respond(/get/i.test(q) ? "Earn credits" : "Book a lesson");
  const direction = teach.exec(q);
  const match = direction ?? learn.exec(q);
  const follow =
    previous?.search && /^(?:what about|how about|try|instead) (.+)$/i.exec(q);
  if (!match || /^(?:show|find|search for) (?:me )?my /i.test(q)) {
    const answer = topics.find(([pattern]) => pattern.test(q));
    if (answer) return answer[1];
  }
  const type: Kind | undefined = direction
    ? "want"
    : match
      ? "offer"
      : follow
        ? previous?.search?.type
        : previous?.asking;
  if (type) {
    const keyword = (match?.[1] ?? follow?.[1] ?? q)
      .replace(/^(?:a|an) /i, "")
      .replace(/ (?:lessons?|tutors?|teachers?|classes|please)$/i, "")
      .trim();
    if (
      /^[\p{L}\p{N}.+#&][\p{L}\p{N} \-'.+#&/]{0,59}$/u.test(keyword) &&
      /\p{L}/u.test(keyword) &&
      !/\b(?:password|secret|token|email|private key|phone)\b|\d{6}/i.test(
        keyword,
      )
    ) {
      return {
        text: "Searching public listings…",
        search: { type, keyword, offset: 0 },
      };
    }
    return {
      ...start(type),
      text: "Please enter just a short skill name, such as Python. Leave out contact details and passwords.",
    };
  }
  if (
    /^[\p{L}][\p{L}+#.-]{1,28}$/u.test(q) &&
    !/password|secret|token/i.test(q)
  )
    return {
      text: "Do you want to learn or teach this skill? Choose a search below.",
      prompts: ["Find " + q, "I can teach " + q],
    };
  return {
    text: "I can help with SkillLoop and public listings. Try “Find Python” or “I can teach React”, or ask about credits, trust or trades.",
    prompts: help,
  };
}
