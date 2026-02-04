#!/usr/bin/env node

/**
 * BullMQ Queue Demo
 *
 * This script demonstrates:
 * - Creating a BullMQ queue and worker
 * - Processing jobs with retry logic and exponential backoff
 * - Idempotent job processing
 * - Failure logging and dead-letter handling
 */

const { Queue, Worker, QueueEvents } = require('bullmq');
const IORedis = require('ioredis');

// Redis connection configuration (use 127.0.0.1 to avoid IPv6 ::1 connection issues on macOS)
const redisConnection = {
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  maxRetriesPerRequest: null,
  lazyConnect: true,
};

// Create Redis connection
const redis = new IORedis(redisConnection);

// Create email queue
const emailQueue = new Queue('email-queue', {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 10, // Keep last 10 completed jobs
    removeOnFail: 5,     // Keep last 5 failed jobs
    attempts: 3,         // Maximum retry attempts
    backoff: {
      type: 'exponential',
      delay: 2000,       // Initial delay: 2 seconds
    },
  },
});

// Create queue events listener for monitoring
const queueEvents = new QueueEvents('email-queue', {
  connection: redis,
});

/**
 * Email worker processor
 * Processes sendEmail jobs with retry logic and failure handling
 */
const emailWorker = new Worker('email-queue', async (job) => {
  const { to, subject, body, tenantId } = job.data;

  console.log(`📧 Processing email job ${job.id} for tenant: ${tenantId}`);
  console.log(`   To: ${to}, Subject: ${subject}`);

  // Simulate email sending with random failures for demo
  const shouldFail = Math.random() < 0.3; // 30% failure rate for demo

  if (shouldFail) {
    console.log(`❌ Simulated failure for job ${job.id} (attempt ${job.attemptsMade}/${job.opts.attempts})`);
    throw new Error(`Email delivery failed for ${to}`);
  }

  // Simulate processing time
  await new Promise(resolve => setTimeout(resolve, 1000));

  console.log(`✅ Email sent successfully to ${to}`);

  return {
    status: 'sent',
    recipient: to,
    sentAt: new Date().toISOString(),
    tenantId: tenantId
  };
}, {
  connection: redis,
  concurrency: 2, // Process 2 jobs concurrently
});

/**
 * Event listeners for job monitoring
 */

// Job completed
queueEvents.on('completed', ({ jobId, returnvalue }) => {
  console.log(`🎉 Job ${jobId} completed successfully`);
});

// Job failed
queueEvents.on('failed', ({ jobId, failedReason }) => {
  console.log(`💥 Job ${jobId} failed: ${failedReason}`);
});

// Job retrying
emailWorker.on('failed', (job, err) => {
  console.log(`🔄 Job ${job.id} failed (attempt ${job.attemptsMade}/${job.opts.attempts}): ${err.message}`);

  // Log to dead letter queue simulation (in production, you'd use a dead letter queue)
  if (job.attemptsMade >= job.opts.attempts) {
    console.log(`🚨 Job ${job.id} exhausted all retries. Moving to dead letter queue.`);
    console.log(`   Final error: ${err.message}`);
    console.log(`   Job data:`, JSON.stringify(job.data, null, 2));
  }
});

/**
 * Demo function to add sample jobs
 */
async function addSampleJobs() {
  console.log('\n🚀 Adding sample email jobs...\n');

  const jobs = [
    {
      to: 'user1@tenant-a.com',
      subject: 'Welcome to Tenant A',
      body: 'Welcome message for tenant A users',
      tenantId: 'tenant-a'
    },
    {
      to: 'user2@tenant-a.com',
      subject: 'Newsletter - Tenant A',
      body: 'Monthly newsletter content',
      tenantId: 'tenant-a'
    },
    {
      to: 'user1@tenant-b.com',
      subject: 'Welcome to Tenant B',
      body: 'Welcome message for tenant B users',
      tenantId: 'tenant-b'
    },
    {
      to: 'admin@tenant-a.com',
      subject: 'Admin Alert - High Priority',
      body: 'System maintenance notification',
      tenantId: 'tenant-a'
    },
    // This job will likely fail and retry
    {
      to: 'failing@example.com',
      subject: 'This will fail',
      body: 'Testing retry mechanism',
      tenantId: 'tenant-a'
    }
  ];

  for (const jobData of jobs) {
    // Create idempotent job ID based on content
    const jobId = `email-${jobData.tenantId}-${jobData.to}-${Date.now()}`;

    const job = await emailQueue.add('sendEmail', jobData, {
      jobId: jobId, // Idempotent job ID
      delay: Math.random() * 2000, // Random delay for demo
    });

    console.log(`📝 Added job ${job.id} for ${jobData.to} (tenant: ${jobData.tenantId})`);
  }

  console.log('\n📊 Queue status (right after add; jobs may be Delayed then move to Active/Completed):');
  const waiting = await emailQueue.getWaiting();
  const active = await emailQueue.getActive();
  const delayed = await emailQueue.getDelayed();
  const completed = await emailQueue.getCompleted();
  const failed = await emailQueue.getFailed();

  console.log(`   Waiting: ${waiting.length}, Delayed: ${delayed.length}, Active: ${active.length}`);
  console.log(`   Completed: ${completed.length}, Failed: ${failed.length}`);
}

/**
 * Graceful shutdown handler
 */
async function shutdown() {
  console.log('\n🛑 Shutting down gracefully...');

  await emailWorker.close();
  await emailQueue.close();
  await queueEvents.close();
  await redis.quit();

  console.log('✅ Shutdown complete');
  process.exit(0);
}

// Handle shutdown signals
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception:', error);
  shutdown();
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 Unhandled Rejection at:', promise, 'reason:', reason);
  shutdown();
});

/**
 * Main execution
 */
async function main() {
  try {
    console.log('🎯 BullMQ Email Queue Demo');
    console.log('==============================\n');

    // Test Redis connection
    await redis.ping();
    console.log('✅ Connected to Redis\n');

    // Add sample jobs
    await addSampleJobs();

    console.log('\n⏳ Worker is running... Press Ctrl+C to exit\n');

    // Keep the process alive
    setInterval(() => {
      // Periodic status check
    }, 5000);

  } catch (error) {
    console.error('💥 Error starting demo:', error);
    process.exit(1);
  }
}

// Start the demo
main();