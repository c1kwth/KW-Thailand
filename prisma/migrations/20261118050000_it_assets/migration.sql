-- CreateTable
CREATE TABLE `identity_module_grants` (
    `user_id` VARCHAR(191) NOT NULL,
    `module` VARCHAR(32) NOT NULL,
    `level` ENUM('READ', 'MANAGE') NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`user_id`, `module`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_categories` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `version` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    `archived_at` DATETIME(3) NULL,

    UNIQUE INDEX `it_categories_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_locations` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `version` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    `archived_at` DATETIME(3) NULL,

    UNIQUE INDEX `it_locations_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_custodians` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `version` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    `reference` VARCHAR(80) NULL,
    `archived_at` DATETIME(3) NULL,

    UNIQUE INDEX `it_custodians_reference_key`(`reference`),
    INDEX `it_custodians_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_assets` (
    `id` VARCHAR(191) NOT NULL,
    `tag` VARCHAR(48) NOT NULL,
    `brand` VARCHAR(80) NOT NULL,
    `model` VARCHAR(120) NOT NULL,
    `serial` VARCHAR(80) NULL,
    `category_id` VARCHAR(191) NOT NULL,
    `location_id` VARCHAR(191) NOT NULL,
    `custodian_id` VARCHAR(191) NULL,
    `status` ENUM('available', 'assigned', 'repair', 'retired') NOT NULL DEFAULT 'available',
    `version` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    `purchased_on` DATE NULL,
    `warranty_until` DATE NULL,
    `notes` VARCHAR(1000) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `it_assets_tag_key`(`tag`),
    UNIQUE INDEX `it_assets_serial_key`(`serial`),
    INDEX `it_assets_status_updated_at_id_idx`(`status`, `updated_at`, `id`),
    INDEX `it_assets_category_id_location_id_idx`(`category_id`, `location_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_assignments` (
    `id` VARCHAR(191) NOT NULL,
    `asset_id` VARCHAR(191) NOT NULL,
    `custodian_id` VARCHAR(191) NOT NULL,
    `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `returned_at` DATETIME(3) NULL,
    `note` VARCHAR(500) NOT NULL DEFAULT '',

    INDEX `it_assignments_asset_id_returned_at_idx`(`asset_id`, `returned_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_repairs` (
    `id` VARCHAR(191) NOT NULL,
    `asset_id` VARCHAR(191) NOT NULL,
    `issue` VARCHAR(1000) NOT NULL,
    `vendor` VARCHAR(120) NOT NULL,
    `resolution` VARCHAR(1000) NOT NULL DEFAULT '',
    `opened_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `closed_at` DATETIME(3) NULL,

    INDEX `it_repairs_asset_id_closed_at_idx`(`asset_id`, `closed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_photos` (
    `id` VARCHAR(191) NOT NULL,
    `asset_id` VARCHAR(191) NOT NULL,
    `storage_key` VARCHAR(80) NULL,
    `state` ENUM('PENDING', 'READY', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `mime` VARCHAR(40) NOT NULL DEFAULT 'image/webp',
    `size` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `it_photos_storage_key_key`(`storage_key`),
    INDEX `it_photos_asset_id_state_idx`(`asset_id`, `state`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_audit_events` (
    `id` VARCHAR(191) NOT NULL,
    `actor_id` VARCHAR(191) NOT NULL,
    `action` VARCHAR(64) NOT NULL,
    `target_id` VARCHAR(191) NOT NULL,
    `details` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `it_audit_events_created_at_id_idx`(`created_at`, `id`),
    INDEX `it_audit_events_target_id_created_at_idx`(`target_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `it_mutation_receipts` (
    `actor_id` VARCHAR(191) NOT NULL,
    `key` CHAR(36) NOT NULL,
    `digest` CHAR(64) NOT NULL,
    `result` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`actor_id`, `key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `identity_module_grants` ADD CONSTRAINT `identity_module_grants_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `identity_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_assets` ADD CONSTRAINT `it_assets_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `it_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_assets` ADD CONSTRAINT `it_assets_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `it_locations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_assets` ADD CONSTRAINT `it_assets_custodian_id_fkey` FOREIGN KEY (`custodian_id`) REFERENCES `it_custodians`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_assignments` ADD CONSTRAINT `it_assignments_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `it_assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_assignments` ADD CONSTRAINT `it_assignments_custodian_id_fkey` FOREIGN KEY (`custodian_id`) REFERENCES `it_custodians`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_repairs` ADD CONSTRAINT `it_repairs_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `it_assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_photos` ADD CONSTRAINT `it_photos_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `it_assets`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `it_audit_events` ADD CONSTRAINT `it_audit_events_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `identity_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
