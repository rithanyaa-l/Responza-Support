import bcrypt from 'bcryptjs';
import { User, toPublicUser, type Role, type UserDoc } from '../../models/User.js';
import { Template } from '../../models/Template.js';
import { ApiError } from '../../utils/ApiError.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/tokens.js';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('responza-timing-guard', BCRYPT_ROUNDS);

export const hashPassword = (plain: string) => bcrypt.hash(plain, BCRYPT_ROUNDS);

function issueTokens(user: UserDoc) {
  return {
    accessToken: signAccessToken({ sub: user.id, name: user.name, role: user.role as Role }),
    refreshToken: signRefreshToken({ sub: user.id, ver: user.tokenVersion }),
  };
}

export async function login(email: string, password: string) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, 'Incorrect email or password', 'INVALID_CREDENTIALS');
  if (!user.active) throw new ApiError(403, 'Your account is disabled. Contact your admin.', 'ACCOUNT_DISABLED');
  user.lastLoginAt = new Date();
  await user.save();
  return { user: toPublicUser(user), ...issueTokens(user) };
}

export async function refresh(refreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.');
  }
  const user = await User.findById(payload.sub);
  if (!user || !user.active || user.tokenVersion !== payload.ver) {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.');
  }
  return { user: toPublicUser(user), ...issueTokens(user) };
}

export async function getMe(userId: string) {
  const user = await User.findById(userId);
  if (!user || !user.active) throw ApiError.unauthorized();
  return toPublicUser(user);
}

export async function updateProfile(userId: string, data: { name: string; designation: string; team: string }) {
  const user = await User.findByIdAndUpdate(userId, data, { new: true, runValidators: true });
  if (!user) throw ApiError.notFound('User not found');
  return toPublicUser(user);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw ApiError.notFound('User not found');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion += 1;
  await user.save();
  return { user: toPublicUser(user), ...issueTokens(user) };
}

export async function myStats(userId: string) {
  const [created, updated] = await Promise.all([
    Template.countDocuments({ ownerId: userId }),
    Template.countDocuments({ updatedById: userId }),
  ]);
  return { created, updated };
}
