/* Persist the last logged call result on the lead so outcomes logged from the
   research brief (Connected, No answer, Call later) stay on the record. */
ALTER TABLE "Prospect" ADD COLUMN "lastCallResult" TEXT;
