import express from 'express';
import bodyParser from 'body-parser';
import crypto from 'crypto';
export class WebhookServer {
    app = express();
    port;
    secret;
    queue;
    repo;
    constructor(port, secret, queue, repo) {
        this.port = port;
        this.secret = secret;
        this.queue = queue;
        this.repo = repo;
        this.setupRoutes();
    }
    verifySignature(req, _res, buf) {
        const signature = req.headers['x-hub-signature-256'];
        if (!signature) {
            throw new Error('No signature found on request');
        }
        const hmac = crypto.createHmac('sha256', this.secret);
        hmac.update(buf);
        const expectedSignature = 'sha256=' + hmac.digest('hex');
        if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
            throw new Error('Invalid signature');
        }
    }
    setupRoutes() {
        // Only verify if secret is configured
        const verify = this.secret ? this.verifySignature.bind(this) : undefined;
        this.app.use(bodyParser.json({ verify }));
        this.app.post('/webhook', async (req, res) => {
            try {
                const event = req.headers['x-github-event'];
                if (event === 'pull_request') {
                    const payload = req.body;
                    if (payload.action === 'opened' || payload.action === 'synchronize') {
                        const prNumber = payload.pull_request.number;
                        const repositoryFullName = payload.repository.full_name;
                        // 1. Create Job in DB
                        const jobId = crypto.randomUUID();
                        await this.repo.createJob({
                            id: jobId,
                            pullRequestNumber: prNumber,
                            repositoryFullName: repositoryFullName,
                            status: 'pending'
                        });
                        // 2. Enqueue Job
                        await this.queue.enqueue({
                            pullRequestNumber: prNumber,
                            repositoryFullName: repositoryFullName
                        });
                        res.status(202).send('Job accepted');
                        return;
                    }
                }
                res.status(200).send('Event ignored');
            }
            catch (error) {
                console.error('Webhook error:', error);
                res.status(500).send('Internal Server Error');
            }
        });
    }
    start() {
        return this.app.listen(this.port, () => {
            console.log('Webhook server listening on port ' + this.port);
        });
    }
}
