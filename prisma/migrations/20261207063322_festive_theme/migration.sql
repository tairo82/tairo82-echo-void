-- AlterTable
ALTER TABLE "ServerSettings" ADD COLUMN     "festiveGreeting" VARCHAR(200) NOT NULL DEFAULT 'С наступающим Новым годом! Пусть в новом году Пустота будет к вам благосклонна.',
ADD COLUMN     "festiveMode" VARCHAR(8) NOT NULL DEFAULT 'auto';
