-- AlterTable
ALTER TABLE `ticket` ADD COLUMN `deletedAt` DATETIME(3) NULL,
    ADD COLUMN `deletedById` INTEGER NULL;

-- CreateIndex
CREATE INDEX `Ticket_deletedAt_idx` ON `Ticket`(`deletedAt`);

-- AddForeignKey
ALTER TABLE `Ticket` ADD CONSTRAINT `Ticket_deletedById_fkey` FOREIGN KEY (`deletedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
