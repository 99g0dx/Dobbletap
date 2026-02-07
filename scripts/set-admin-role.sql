-- Set admin role for a user
-- This sets the admin role based on the ADMIN_EMAIL from edge functions
-- Default: solomonidrissu@gmail.com

-- Option 1: Set by email (using default admin email)
UPDATE profiles
SET role = 'admin'
WHERE email = 'solomonidrissu@gmail.com';

-- Option 2: Set by your own email (replace with your email)
-- UPDATE profiles
-- SET role = 'admin'
-- WHERE email = 'your-email@example.com';

-- Option 3: Set by user_id (if you know your user ID from auth.users)
-- UPDATE profiles
-- SET role = 'admin'
-- WHERE user_id = 'your-user-id-here';

-- Check current user's profile (run this while logged in to see your email)
-- SELECT user_id, email, role, account_type
-- FROM profiles
-- WHERE user_id = auth.uid();

-- Verify all admins
SELECT user_id, email, role, account_type
FROM profiles
WHERE role = 'admin';
