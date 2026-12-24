/**
 * The English error texts. The database and the client throw these, so the app
 * needs them in every language to recognize an error. The other languages keep
 * theirs under `errors` in their own file.
 */
export const errorTexts = {
  signInToCreate: 'You must be signed in to create a room.',
  adminPassword: 'Incorrect admin password. Room creation is restricted.',
  roomCode: 'Could not generate a unique room code. Please try again.',
  signInToJoin: 'You must be signed in to join a room.',
  roomNotFound: 'Room not found. Please verify the room code.',
  roomPasswordNeeded: 'This room needs a password.',
  roomPasswordWrong: 'The room password is wrong.',
  removedFromRoom: 'The host removed you from this room.',
  notInRoom: 'You are not in this room.',
  hostOnly: 'Only the host can do this.',
  tooOften: 'You are doing this too often. Wait a moment and try again.',
  lobbyOnly: 'This can only be changed in the lobby.',
  invalidDeck: 'The deck contains an invalid role or count.',
  tooFewPlayers: 'At least 3 players are needed to start.',
  deckSize: 'The deck must have exactly one role per player.',
  notNight: 'It is not night.',
  notTonight: 'You cannot do this tonight.',
  abilityUsed: 'You have already used your ability tonight.',
  invalidTarget: 'You cannot choose this player.',
  nightNotDone: 'Some players have not finished their night action yet.',
  votingClosed: 'Voting is not open.',
  deadCannotVote: 'Dead players cannot vote.',
  votesMissing: 'Some players have not voted yet.',
  hunterOnly: 'Only the Hunter can take this shot.',
  mayorOnly: 'Only a living Mayor can come forward, and only during the day.',
  noBotRoom: 'There is no room for another bot.',
  channelClosed: 'You cannot write to this channel.',
  notConfigured: 'Supabase is not configured!',
  anonymousOff: 'Anonymous sign-ins are off in your Supabase project. Turn them on in the Authentication settings.',
  schemaOutdated: 'Your Supabase schema is out of date. Run supabase/schema.sql again in the SQL Editor.',
  unreachable: 'Cannot reach the server. Check your internet connection. If it works, the Supabase project may be paused.',
  unknown: 'Something went wrong. Please try again.',
};
