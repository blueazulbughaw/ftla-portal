// The Hub Guide's questions and answers. Members see the first list; community admins and leads
// also see the admin list. Keep the wording in step with the buttons and labels in the app.

export type Faq = { q: string; a: string };

/** For everyone in the hub. `contact` is the community's contact email, when it has one. */
export function memberFaqs(community: string, contact?: string | null): Faq[] {
  return [
    { q: "What is the Community Hub?", a: `Your home for ${community}: upcoming events, the people in your community, prayer requests and your own profile, all in one place.` },
    { q: "How do I join a community?", a: "Open the invite link or scan the QR code your community shares, then sign in with Google or your email. You join right away." },
    { q: "How do I say I'm coming to an event?", a: "Open the event in your hub and tap I'm going. If plans change, tap I can't make it." },
    { q: "How do I check in at an event?", a: "On the day of the event, open it in your hub and tap I'm here when you arrive. Check-in only opens on the event day." },
    { q: "Who sees that I'm going or checked in?", a: "Your name shows on the event's list only if you chose to be listed in the member directory (tap Show me on the list). Everyone else is counted without a name." },
    { q: "Who can see my profile?", a: "Your share card shows only the details you switch on under What your card shows. Your headline, skills and interests always show. Your sign-in email is never shared." },
    { q: "Who can see my meal preferences?", a: "Only you and the event's organizers. They use them to plan food." },
    { q: "Where is my schedule saved?", a: "In your account, so it shows up on any device you sign in on." },
    { q: "Is my checklist saved?", a: "Checklist ticks are saved on this phone or computer only. On another device they start unticked." },
    { q: "Who can see my prayer request?", a: "Everyone in your community can read it. Your name shows only if you chose \"Yes, show my name\". When someone prays, everyone can see their name, but the words of their prayer are only for you." },
    { q: "Who can read the prayer I write for someone?", a: "Only the person you prayed for. Others only see that you prayed. Tap Sent My Prayers again to take it back." },
    { q: "Can I put the hub on my phone like an app?", a: "Yes. When the install banner shows, tap Install. On iPhone, tap Share, then Add to Home Screen." },
    {
      q: "Who do I ask for help?",
      a: contact ? `Email ${contact}, or find one of the hosts at the event.` : `Ask one of the ${community} hosts at the event, or reply to any email from your community.`,
    },
  ];
}

/** For community admins and leads, about the Admin hub. */
export const ADMIN_FAQS: Faq[] = [
  { q: "How do I create an event?", a: "In the Admin hub, open Events Settings and tap Add an event. Fill in the Basics tab (name, date, time and place), then tap Create event." },
  { q: "How do I publish an event?", a: "In the event's Basics tab, under Status and sharing, tick Published. Until then it's a draft that only your team can see." },
  { q: "Do I need to press Save?", a: "No. Once an event is created, every change saves by itself. The bottom of the page says when it last saved." },
  { q: "How do I add parts like Know before you go, Agenda or Food?", a: "Switch the section on in its tab. Switching it on also shows it on the public event page; untick Show on the public event page to keep it to the attendee hub." },
  { q: "How do I change the order of the event page?", a: "In the event's Basics tab, use Page order to move sections up or down. Sections with nothing filled in are skipped." },
  { q: "How do I copy an event for next time?", a: "Open the event and tap Use as template beside its name. Pick the new date; you can also copy the planning to-dos, budget and lists." },
  { q: "How do I mark an event postponed or cancelled?", a: "In the Basics tab, under Is it still happening?, pick Postponed or Cancelled and add a short note. It shows at the top of the event page." },
  { q: "How do I set up registration?", a: "In the Basics tab, add the registration page URL and pick Luma, Partiful or Eventbrite. The event page's button says Register on Luma, RSVP on Partiful or Get tickets on Eventbrite." },
  { q: "How do I invite people to the community?", a: "Open Members Settings, then the Invite to Community tab. Copy the link to share, or download the QR code for a slide, flyer or welcome table." },
  { q: "How do I make someone an admin or a lead?", a: "In Members Settings, on Members & Roles, tick Community Admin or Lead next to their name. It saves right away. Community Admins change settings and roles; Leads add and edit events." },
  { q: "What is the Community Email Domain?", a: "An optional setting in Community Settings. When it's set, only people who sign in with an email at that domain can be made Leads." },
  { q: "How do I edit the homepage?", a: "Open Homepage Settings. Add sections, drag them into order, hide them with the switch, or tap Edit to change the words. Banner, Donate and Team can each be added once." },
  { q: "How do I add a video?", a: "On the homepage, add a Video section. For a hackathon, use Video and custom HTML in the Hackathon tab. Paste a YouTube, Vimeo or Loom link and it plays on the page." },
  { q: "Who sees event planning?", a: "Only your team. To-dos can be assigned to your leads, and each note shows who wrote it and who edited it last." },
  { q: "How do I send an update to attendees?", a: "Open the event's Announcements tab and post it. People who added the event see it in their hub." },
  { q: "Where do I see who signed up and who came?", a: "Open the event's Attendees report tab (it needs the Reporting add-on). Tap Download CSV for a spreadsheet." },
];
