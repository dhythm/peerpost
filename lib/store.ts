import { domain } from './domain';
import { transact } from './database';

type Domain = ReturnType<typeof domain>;
function command<Args extends unknown[], Result>(
  select: (operations: Domain) => (...args: Args) => Result,
) {
  return (...args: Args) => transact((data) => select(domain(data))(...args));
}
const store = {
  state: command((operations) => operations.state),
  users: command((operations) => operations.users),
  signIn: command((operations) => operations.signIn),
  signOut: command((operations) => operations.signOut),
  sessionUser: command((operations) => operations.sessionUser),
  me: command((operations) => operations.me),
  members: command((operations) => operations.members),
  createFeedback: command((operations) => operations.createFeedback),
  drafts: command((operations) => operations.drafts),
  createDraft: command((operations) => operations.createDraft),
  updateDraft: command((operations) => operations.updateDraft),
  deleteDraft: command((operations) => operations.deleteDraft),
  sendDraft: command((operations) => operations.sendDraft),
  sentFeedback: command((operations) => operations.sentFeedback),
  deleteFeedback: command((operations) => operations.deleteFeedback),
  inbox: command((operations) => operations.inbox),
  createThanks: command((operations) => operations.createThanks),
  createBonus: command((operations) => operations.createBonus),
  bonusSummary: command((operations) => operations.bonusSummary),
  review: command((operations) => operations.review),
  actions: command((operations) => operations.actions),
  createAction: command((operations) => operations.createAction),
  updateAction: command((operations) => operations.updateAction),
  deleteAction: command((operations) => operations.deleteAction),
  analytics: command((operations) => operations.analytics),
  managerSummary: command((operations) => operations.managerSummary),
  relations: command((operations) => operations.relations),
  setOpenDate: command((operations) => operations.setOpenDate),
  notifications: command((operations) => operations.notifications),
  markNotificationsRead: command(
    (operations) => operations.markNotificationsRead,
  ),
  advance: command((operations) => operations.advance),
  reset: command((operations) => operations.reset),
};
export default store;
