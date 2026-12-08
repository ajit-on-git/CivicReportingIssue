import dbAdapter from '../services/dbAdapter.js';
import {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
} from '../middleware/authMiddleware.js';
import { AppError } from '../middleware/errorMiddleware.js';

function isValidEmail(email) {
  return typeof email === 'string' && /^\S+@\S+\.\S+$/.test(email.trim());
}

export async function getSetupStatus(_req, res, next) {
  try {
    const adminCount = await dbAdapter.countAdmins();
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    res.json({
      success: true,
      message: 'Setup status retrieved',
      data: {
        adminSetupRequired: !envConfigured && adminCount === 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function setupInitialAdmin(req, res, next) {
  try {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    const adminCount = await dbAdapter.countAdmins();
    if (envConfigured || adminCount > 0) {
      return next(
        new AppError('Initial municipal admin setup has already been completed.', 403)
      );
    }

    const { name, email, password, phone } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      return next(new AppError('Admin full name must be at least 2 characters.', 400));
    }
    if (!isValidEmail(email)) {
      return next(new AppError('Please provide a valid admin email address.', 400));
    }
    if (!password || String(password).length < 8) {
      return next(new AppError('Admin password must be at least 8 characters long.', 400));
    }

    const admin = await dbAdapter.createUser({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password: String(password),
      phone: String(phone || '').trim(),
      address: 'Municipal Corporation Headquarters',
      role: 'admin',
    });

    const token = signAuthToken(admin);
    setAuthCookie(req, res, token);

    res.status(201).json({
      success: true,
      message: 'Municipal admin account initialized successfully.',
      data: { user: admin, token },
    });
  } catch (err) {
    next(err);
  }
}

export async function registerCitizen(req, res, next) {
  try {
    const { name, email, password, phone, address } = req.body || {};

    if (!name || String(name).trim().length < 2) {
      return next(new AppError('Full name must be at least 2 characters.', 400));
    }
    if (!isValidEmail(email)) {
      return next(new AppError('Please enter a valid email address.', 400));
    }
    if (!password || String(password).length < 8) {
      return next(new AppError('Password must be at least 8 characters long.', 400));
    }

    const existing = await dbAdapter.findUserByEmail(email);
    if (existing) {
      return next(new AppError('An account with this email address already exists.', 409));
    }

    // Security rule: public registration ALWAYS forces citizen role
    const citizen = await dbAdapter.createUser({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password: String(password),
      phone: String(phone || '').trim(),
      address: String(address || '').trim(),
      role: 'citizen',
    });

    const token = signAuthToken(citizen);
    setAuthCookie(req, res, token);

    res.status(201).json({
      success: true,
      message: 'Citizen account created successfully.',
      data: { user: citizen, token },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return next(new AppError('Please enter both your email address and password.', 400));
    }

    const userWithHash = await dbAdapter.findUserByEmail(email, true);
    if (!userWithHash) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const valid = await dbAdapter.verifyPassword(password, userWithHash.password);
    if (!valid) {
      return next(new AppError('Invalid email or password.', 401));
    }

    if (userWithHash.isActive === false) {
      return next(new AppError('This account has been deactivated.', 403));
    }

    const safeUser = await dbAdapter.findUserById(userWithHash._id);
    const token = signAuthToken(safeUser);
    setAuthCookie(req, res, token);

    res.json({
      success: true,
      message: 'Signed in successfully.',
      data: { user: safeUser, token },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res) {
  clearAuthCookie(req, res);
  res.json({
    success: true,
    message: 'Signed out successfully.',
  });
}

export async function getMe(req, res) {
  res.json({
    success: true,
    message: 'Authenticated user profile retrieved.',
    data: { user: req.user },
  });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, phone, address } = req.body || {};
    if (name !== undefined && String(name).trim().length < 2) {
      return next(new AppError('Name must be at least 2 characters.', 400));
    }

    const updated = await dbAdapter.updateUserProfile(req.user._id, {
      name,
      phone,
      address,
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      data: { user: updated },
    });
  } catch (err) {
    next(err);
  }
}
