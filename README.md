# DCC

## Prerequisites

- Node.js (recommended version: 16.x or higher)
- pnpm package manager
- Git

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/harshtolani-34/Dcc_Website.git
   ```
2. Navigate to the project directory:
   ```bash
   cd jhc-dcc
   ```
3. Install the dependencies:
   ```bash
   pnpm install
   ```
4. Start the development server:
   ```bash
   pnpm run dev
   ```

## Admin Authentication

Configure `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `ADMIN_SESSION_SECRET` in the
deployment environment. Generate a strong session secret locally with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Keep the generated value private and do not commit it. Changing the session
secret or either admin credential invalidates all existing admin sessions;
after the deployment is live, authorized admins must sign in again.

This protects the admin UI and stops its Convex query subscriptions while
logged out. It does not add authorization checks to the Convex functions
themselves or restrict the public registration upload endpoint.

## Git Workflow
1. Create a new branch for your feature or bug fix:
   ```bash
   git checkout -b feature/your-feature-name
   ```
2. Make your changes and commit them:
   ```bash
   git add .
   git commit -m "Your commit message"
   ```
3. Push your changes to your forked repository:
   ```bash
   git push origin feature/your-feature-name
   ```
4. Create a pull request on the original repository.  