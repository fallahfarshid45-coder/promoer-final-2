from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def read_root():
    return {"message": "Promoter FastAPI backend is running!"}
