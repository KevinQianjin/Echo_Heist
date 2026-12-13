CREATE TABLE `scores` (
	`player` text NOT NULL,
	`level` integer NOT NULL,
	`mode` text NOT NULL,
	`nickname` text NOT NULL,
	`ticks` integer NOT NULL,
	`retries` integer NOT NULL,
	`medal` text NOT NULL,
	PRIMARY KEY(`player`, `level`, `mode`)
);
--> statement-breakpoint
CREATE INDEX `scores_board` ON `scores` (`level`,`mode`,`ticks`,`retries`);