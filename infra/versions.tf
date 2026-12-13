terraform {
  required_version = ">= 1.14"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "= 5.12.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "= 3.9.1"
    }
  }

  # The state lives in the practice's subscription, so it does not depend
  # on one person's machine. Where exactly comes from an ignored
  # *.tfbackend file: terraform init -backend-config=prod.tfbackend
  backend "azurerm" {
    use_cli = true
  }
}

provider "azurerm" {
  features {}
  subscription_id = var.subscription_id
}
