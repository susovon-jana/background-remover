
### 2. Fresh Push to GitHub

```bash
Remove-Item -Recurse -Force .git
git init
git add .
git commit -m "CitePilot v1.0.0"
git branch -M main
git remote add origin https://github.com/susovon-jana/background-remover.git
git push -u origin main --force
```

### 3. Regular Updates Github Prompts

```bash
git add .
git commit -m "CitePilot v2.6.16"
git push -u origin main
```

# 4. GitHub Fresh Push — Reset Commit History

This guide completely resets the local Git history in the **same project folder** and pushes the project to the existing GitHub repository as a **fresh Commit #1**.

> **Repository:** `https://github.com/susovon-jana/CitePilot.git`

---

## One-Block Fresh Push Command


```powershell
Remove-Item -Recurse -Force .git
git init
git add .
git commit -m "CitePilot v1.0.0"
git branch -M main
git remote add origin https://github.com/susovon-jana/CitePilot.git
git push -u origin main --force
```

---

## One-Block Normal Update Command

```powershell
git add .
git commit -m "CitePilot v1.0.1"
git push
```


**Do not use `git init` again after the fresh push.**

Only use:

```powershell
git add .
git commit -m "update message"
git push
```
