-- AlterTable
ALTER TABLE `it_categories` ADD COLUMN `spec_presets` JSON NULL;

-- AlterTable
ALTER TABLE `it_assets` ADD COLUMN `specs` JSON NULL;
