-- 「关于我们」和「联系我们」改为在单页里管理，原来站点设置里的公司介绍一起迁过去
INSERT INTO `pages` (`title`, `slug`, `content`, `status`, `in_nav`, `sort`)
VALUES ('About Us', 'about', coalesce((SELECT `value` FROM `settings` WHERE `key` = 'about'), ''), 'published', 1, 10);
--> statement-breakpoint
INSERT INTO `pages` (`title`, `slug`, `status`, `in_nav`, `sort`)
VALUES ('Contact Us', 'contact', 'published', 1, 100);
--> statement-breakpoint
DELETE FROM `settings` WHERE `key` = 'about';
