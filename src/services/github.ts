export async function exportToGithub(token: string, repoName: string, code: string) {
  const headers = {
    'Authorization': `token ${token}`,
    'Accept': 'application/vnd.github.v3+json',
    'Content-Type': 'application/json',
  };

  try {
    // 1. Create Repository
    const createRepoRes = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: repoName,
        description: 'App gerado pela Dominic IA',
        private: false,
        auto_init: true,
      }),
    });

    if (!createRepoRes.ok) {
      const errorData = await createRepoRes.json();
      throw new Error(`Erro ao criar repositório: ${errorData.message}`);
    }

    const repoData = await createRepoRes.json();
    const owner = repoData.owner.login;
    const repo = repoData.name;

    // Helper to create/update a file
    const putFile = async (path: string, content: string, message: string) => {
      // Check if file exists to get its sha
      let sha;
      try {
        const getRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
          headers,
        });
        if (getRes.ok) {
          const fileData = await getRes.json();
          sha = fileData.sha;
        }
      } catch (e) {
        // File doesn't exist, which is fine
      }

      const body: any = {
        message,
        content: btoa(unescape(encodeURIComponent(content))), // Base64 encode
      };
      if (sha) body.sha = sha;

      const putRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body),
      });

      if (!putRes.ok) {
        const errorData = await putRes.json();
        throw new Error(`Erro ao fazer upload do arquivo ${path}: ${errorData.message}`);
      }
    };

    // 2. Upload files
    await putFile('index.html', code, 'Add index.html');
    
    const packageJson = {
      "name": repoName,
      "private": true,
      "version": "0.0.0",
      "type": "module",
      "scripts": {
        "dev": "vite",
        "build": "vite build",
        "preview": "vite preview"
      },
      "devDependencies": {
        "vite": "^5.0.0"
      }
    };
    await putFile('package.json', JSON.stringify(packageJson, null, 2), 'Add package.json');

    const viteConfig = `import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 3000
  }
})`;
    await putFile('vite.config.ts', viteConfig, 'Add vite.config.ts');

    return repoData.html_url;
  } catch (error) {
    console.error('GitHub Export Error:', error);
    throw error;
  }
}
