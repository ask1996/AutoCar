class Controls{

    constructor(controlType){
        this.forward=false;
        this.left=false;
        this.right=false;
        this.reverse=false;
        switch(controlType){
            case "Keys":
                this.#addKeyboardListeners();
                break;
            case "Dummy":
                this.forward=true;
                break;

        }
    }

    #addKeyboardListeners(){
        document.addEventListener("keydown",(event)=>{
            this.#setKey(event.key,true);
        });
        document.addEventListener("keyup",(event)=>{
            this.#setKey(event.key,false);
        });
        // A key released while the window is in the background never sends
        // keyup, which left the car driving or turning on its own after an
        // Alt+Tab. Release everything when focus is lost.
        if(typeof window!=="undefined"){
            window.addEventListener("blur",()=>this.releaseAll());
        }
    }

    releaseAll(){
        this.forward=false;
        this.left=false;
        this.right=false;
        this.reverse=false;
    }

    #setKey(key,pressed){
        switch(key){
            case "ArrowLeft":
                this.left=pressed;
                break;
            case "ArrowRight":
                this.right=pressed;
                break;
            case "ArrowUp":
                this.forward=pressed;
                break;
            case "ArrowDown":
                this.reverse=pressed;
                break;
        }
    }
}