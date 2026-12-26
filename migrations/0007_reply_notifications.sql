-- Reply delivery is independent of the notification sent to the site owner.
ALTER TABLE comments ADD COLUMN reply_mail_status TEXT;
UPDATE comments SET reply_mail_status = 'skipped' WHERE reply IS NOT NULL;
